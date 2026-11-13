"""教学看板接口：7 图统计口径 + 班级/学生/需关注名单管理。

全部端点 TeacherAuth；图表数字优先取 ActivitySnapshot 按日快照聚合，
学习画像在缺失用户快照时回落到 LearningEvent 行为流实时计算。
"""

from __future__ import annotations

from collections import Counter
from datetime import timedelta

from django.db.models import Count
from django.utils import timezone
from ninja import Router

from apps.accounts.models import Class, ClassStudent, User
from apps.common.api_errors import ApiError, conflict, not_found
from apps.common.api_schemas import iso
from apps.common.api_security import TeacherAuth
from apps.common.choices import UserRole, WatchLevel, WorkType
from apps.stats.models import ActivitySnapshot, LearningEvent, StudentWatchlist
from apps.stats.schemas import ChartSlice
from apps.works.models import Work
from apps.workspace.schemas import (
    ClassOut,
    DifficultTopic,
    LearningProfileOut,
    StudentBriefOut,
    UsagePoint,
    WatchlistCreateIn,
    WatchlistOut,
    WordTerm,
)

router = Router(tags=["教学看板"], auth=TeacherAuth())

WINDOW_DAYS = 30
QUALITY_LABELS = {
    "excellent": "优秀",
    "good": "良好",
    "pass": "合格",
    "needs_work": "待提升",
}


def _platform_snapshots(days: int):
    start = timezone.localdate() - timedelta(days=max(days, 1) - 1)
    return list(
        ActivitySnapshot.objects.filter(scope="platform", stat_date__gte=start).order_by("stat_date")
    )


# ---------- 1. 使用曲线 ----------
@router.get("/workspace/dashboard/usage", response=list[UsagePoint], summary="使用曲线（平台日快照）")
def usage_curve(request, days: int = WINDOW_DAYS):
    return [
        UsagePoint(
            date=snap.stat_date.isoformat(),
            activeUsers=snap.metrics.get("active_users", 0),
            views=snap.metrics.get("views", 0),
            asks=snap.metrics.get("asks", 0),
            searches=snap.metrics.get("searches", 0),
        )
        for snap in _platform_snapshots(days)
    ]


# ---------- 2. 提问词云 ----------
@router.get("/workspace/dashboard/word-cloud", response=list[WordTerm], summary="提问词云（快照词频 + 真实 ask 事件）")
def word_cloud(request, days: int = WINDOW_DAYS):
    counter: Counter[str] = Counter()
    snapshots = _platform_snapshots(days)
    for snap in snapshots:
        counter.update(snap.metrics.get("asks_top_terms", []))

    start = timezone.localdate() - timedelta(days=max(days, 1) - 1)
    event_terms = (
        LearningEvent.objects.filter(event_type="ask", created_at__date__gte=start)
        .values_list("payload__term", flat=True)
    )
    counter.update(term for term in event_terms if term)
    return [WordTerm(name=name, value=value) for name, value in counter.most_common(30)]


# ---------- 3. 高频难点 TOP5 ----------
@router.get("/workspace/dashboard/difficult", response=list[DifficultTopic], summary="高频难点 TOP5（最近快照）")
def difficult_topics(request):
    snap = ActivitySnapshot.objects.filter(scope="platform").order_by("-stat_date").first()
    if snap is None:
        return []
    raw = snap.metrics.get("top_difficult", [])
    topics = [
        DifficultTopic(topic=item["topic"], heat=item["heat"])
        for item in raw
        if isinstance(item, dict) and "topic" in item
    ]
    return sorted(topics, key=lambda item: item.heat, reverse=True)[:5]


# ---------- 4. 提交行为饼图 ----------
@router.get("/workspace/dashboard/submit-types", response=list[ChartSlice], summary="提交行为饼图（按作品类型汇总）")
def submit_types(request, days: int = WINDOW_DAYS):
    totals: Counter[str] = Counter()
    for snap in _platform_snapshots(days):
        totals.update(snap.metrics.get("submit_by_type", {}))
    labels = dict(WorkType.choices)
    return [
        ChartSlice(name=labels.get(code, code), value=value)
        for code, value in totals.most_common()
        if value > 0
    ]


# ---------- 5. 质量分布柱图 ----------
@router.get("/workspace/dashboard/quality", response=list[ChartSlice], summary="提交质量分布柱图")
def quality_distribution(request, days: int = WINDOW_DAYS):
    totals: Counter[str] = Counter()
    for snap in _platform_snapshots(days):
        totals.update(snap.metrics.get("quality_distribution", {}))
    return [
        ChartSlice(name=QUALITY_LABELS[code], value=totals.get(code, 0))
        for code in ("excellent", "good", "pass", "needs_work")
    ]


# ---------- 6. 学习画像环图 ----------
def _profile_from_events(student: User) -> LearningProfileOut:
    """无用户快照时的兜底口径：按行为流事件归类占比。"""
    rows = (
        LearningEvent.objects.filter(user=student)
        .values("event_type")
        .annotate(n=Count("id"))
    )
    counts = {row["event_type"]: row["n"] for row in rows}
    groups = {
        "view": counts.get("view", 0) + counts.get("search", 0),
        "ask": counts.get("ask", 0),
        "submit": counts.get("submit", 0),
        "interact": counts.get("favorite", 0) + counts.get("claim", 0),
    }
    total = sum(groups.values())
    if total == 0:
        ratios = {"view": 0, "ask": 0, "submit": 0, "interact": 0}
    else:
        ratios = {key: round(value * 100 / total) for key, value in groups.items()}
        # 四舍五入后补齐到 100，差额计入最大分组
        drift = 100 - sum(ratios.values())
        if drift:
            ratios[max(ratios, key=ratios.get)] += drift
    return LearningProfileOut(
        studentId=student.id,
        studentName=student.display_name or student.username,
        source="events",
        viewRatio=ratios["view"],
        askRatio=ratios["ask"],
        submitRatio=ratios["submit"],
        interactRatio=ratios["interact"],
        totalEvents=total,
    )


@router.get("/workspace/dashboard/learning-profile", response=LearningProfileOut,
            summary="学生学习画像环图（用户快照优先，缺失则行为流实时计算）")
def learning_profile(request, studentId: int):
    student = User.objects.filter(id=studentId, role=UserRole.STUDENT).first()
    if student is None:
        raise not_found("学生不存在", "student_not_found")
    snap = (
        ActivitySnapshot.objects.filter(scope="user", ref_id=studentId)
        .order_by("-stat_date")
        .first()
    )
    if snap is None:
        return _profile_from_events(student)
    metrics = snap.metrics
    ratios = {
        "view": metrics.get("view_ratio", 0),
        "ask": metrics.get("ask_ratio", 0),
        "submit": metrics.get("submit_ratio", 0),
        "interact": metrics.get("interact_ratio", 0),
    }
    # 环图契约：四档占比之和必须为 100；种子各档独立采样，读出时按比例归一化
    total_ratio = sum(ratios.values())
    if total_ratio > 0:
        ratios = {key: round(value * 100 / total_ratio) for key, value in ratios.items()}
        drift = 100 - sum(ratios.values())
        if drift:
            ratios[max(ratios, key=ratios.get)] += drift
    return LearningProfileOut(
        studentId=student.id,
        studentName=student.display_name or student.username,
        source="snapshot",
        viewRatio=ratios["view"],
        askRatio=ratios["ask"],
        submitRatio=ratios["submit"],
        interactRatio=ratios["interact"],
        totalEvents=metrics.get("total_events", 0),
    )


# ---------- 7. 需关注名单 ----------
def _watchlist_out(row: StudentWatchlist) -> WatchlistOut:
    student = row.student
    return WatchlistOut(
        id=row.id,
        studentId=student.id,
        studentName=student.display_name or student.username,
        className=student.class_name,
        level=row.level,
        reason=row.reason,
        isResolved=row.is_resolved,
        createdAt=iso(row.created_at),
    )


@router.get("/workspace/watchlist", response=list[WatchlistOut], summary="需关注学生名单（未解除优先）")
def watchlist(request):
    rows = (
        StudentWatchlist.objects.select_related("student", "teacher")
        .order_by("is_resolved", "-created_at")
    )
    return [_watchlist_out(row) for row in rows]


@router.post("/workspace/watchlist", response=WatchlistOut, summary="加入需关注名单")
def add_watchlist(request, payload: WatchlistCreateIn):
    student = User.objects.filter(id=payload.studentId, role=UserRole.STUDENT).first()
    if student is None:
        raise not_found("学生不存在", "student_not_found")
    if payload.level not in WatchLevel.values:
        raise ApiError(422, "关注级别仅支持 info/warning/danger", "invalid_watch_level")
    if StudentWatchlist.objects.filter(teacher=request.auth, student=student).exists():
        raise conflict("该学生已在你的关注名单中", "watchlist_duplicate")
    row = StudentWatchlist.objects.create(
        teacher=request.auth, student=student, level=payload.level, reason=payload.reason.strip()
    )
    return _watchlist_out(row)


@router.post("/workspace/watchlist/{watch_id}/resolve", response=WatchlistOut, summary="解除关注")
def resolve_watchlist(request, watch_id: int):
    row = StudentWatchlist.objects.select_related("student").filter(id=watch_id).first()
    if row is None:
        raise not_found("关注记录不存在", "watchlist_not_found")
    if not row.is_resolved:
        row.is_resolved = True
        row.save(update_fields=["is_resolved", "updated_at"])
    return _watchlist_out(row)


# ---------- 班级与学生 ----------
@router.get("/workspace/classes", response=list[ClassOut], summary="教师带班列表（含学生数）")
def class_list(request):
    classes = Class.objects.select_related("teacher").annotate(student_count=Count("students")).order_by("id")
    return [
        ClassOut(
            id=clazz.id,
            name=clazz.name,
            school=clazz.school,
            teacherName=clazz.teacher.display_name if clazz.teacher else "",
            studentCount=clazz.student_count,
        )
        for clazz in classes
    ]


@router.get("/workspace/classes/{class_id}/students", response=list[StudentBriefOut],
            summary="班级学生明细（行为事件数/作品数）")
def class_students(request, class_id: int):
    clazz = Class.objects.filter(id=class_id).first()
    if clazz is None:
        raise not_found("班级不存在", "class_not_found")
    memberships = (
        ClassStudent.objects.filter(clazz=clazz)
        .select_related("student")
        .order_by("student__username")
    )
    student_ids = [m.student_id for m in memberships]
    event_counts = dict(
        LearningEvent.objects.filter(user_id__in=student_ids)
        .values("user_id")
        .annotate(n=Count("id"))
        .values_list("user_id", "n")
    )
    work_counts = dict(
        Work.objects.filter(author_id__in=student_ids)
        .values("author_id")
        .annotate(n=Count("id"))
        .values_list("author_id", "n")
    )
    return [
        StudentBriefOut(
            id=m.student.id,
            username=m.student.username,
            displayName=m.student.display_name or m.student.username,
            className=clazz.name,
            eventCount=event_counts.get(m.student_id, 0),
            workCount=work_counts.get(m.student_id, 0),
        )
        for m in memberships
    ]
