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
    ClassCreateIn,
    ClassCreatedOut,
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
    # 权限口径：教师只能查看自己班级学生的学习画像；管理员不限
    if request.auth.role != UserRole.ADMIN and not ClassStudent.objects.filter(
        student=student, clazz__teacher=request.auth
    ).exists():
        raise ApiError(403, "只能查看自己班级学生的学习画像", "student_not_in_class")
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


@router.get("/workspace/watchlist", response=list[WatchlistOut], summary="需关注学生名单（未解除优先，仅本人的）")
def watchlist(request):
    rows = StudentWatchlist.objects.select_related("student", "teacher").order_by("is_resolved", "-created_at")
    # 教师只见自己创建的关注记录；管理员可看全部
    if request.auth.role != UserRole.ADMIN:
        rows = rows.filter(teacher=request.auth)
    return [_watchlist_out(row) for row in rows]


@router.post("/workspace/watchlist", response=WatchlistOut, summary="加入需关注名单")
def add_watchlist(request, payload: WatchlistCreateIn):
    user: User = request.auth
    student = User.objects.filter(id=payload.studentId, role=UserRole.STUDENT).first()
    if student is None:
        raise not_found("学生不存在", "student_not_found")
    if payload.level not in WatchLevel.values:
        raise ApiError(422, "关注级别仅支持 info/warning/danger", "invalid_watch_level")
    # 教师只能关注自己班级的学生；管理员不限
    if user.role != UserRole.ADMIN and not ClassStudent.objects.filter(
        student=student, clazz__teacher=user
    ).exists():
        raise ApiError(403, "只能关注自己班级的学生", "student_not_in_class")
    if StudentWatchlist.objects.filter(teacher=user, student=student).exists():
        raise conflict("该学生已在你的关注名单中", "watchlist_duplicate")
    row = StudentWatchlist.objects.create(
        teacher=user, student=student, level=payload.level, reason=payload.reason.strip()
    )
    return _watchlist_out(row)


@router.post("/workspace/watchlist/{watch_id}/resolve", response=WatchlistOut, summary="解除关注")
def resolve_watchlist(request, watch_id: int):
    row = StudentWatchlist.objects.select_related("student").filter(id=watch_id).first()
    if row is None:
        raise not_found("关注记录不存在", "watchlist_not_found")
    # 教师只能解除自己创建的记录；管理员不限
    if request.auth.role != UserRole.ADMIN and row.teacher_id != request.auth.id:
        raise ApiError(403, "只能解除自己创建的关注记录", "watchlist_not_owned")
    if not row.is_resolved:
        row.is_resolved = True
        row.save(update_fields=["is_resolved", "updated_at"])
    return _watchlist_out(row)


# ---------- 班级与学生 ----------
@router.get("/workspace/classes", response=list[ClassOut], summary="带班列表（教师仅见自己的班，管理员见全部）")
def class_list(request):
    user: User = request.auth
    classes = Class.objects.select_related("teacher").annotate(student_count=Count("students")).order_by("id")
    # 权限口径：教师只能查看属于自己的班级；管理员可查看全部教师与班级
    if user.role != UserRole.ADMIN:
        classes = classes.filter(teacher=user)
    return [
        ClassOut(
            id=clazz.id,
            name=clazz.name,
            school=clazz.school,
            teacherName=clazz.teacher.display_name if clazz.teacher else "",
            studentCount=clazz.student_count,
            # 邀请码只对带班教师可见，避免越权读取
            inviteCode=clazz.invite_code if clazz.teacher_id == user.id else None,
        )
        for clazz in classes
    ]


@router.post("/workspace/classes", response=ClassCreatedOut, summary="教师建班（自动生成邀请码）")
def create_class(request, payload: ClassCreateIn):
    user: User = request.auth
    if user.role != UserRole.TEACHER:
        raise ApiError(403, "只有教师可以建立班级", "forbidden_role")

    name = payload.name.strip()
    if not name:
        raise ApiError(422, "班级名称不能为空", "class_name_required")
    school = (payload.school or user.school or "").strip()
    if not school:
        raise ApiError(422, "学校不能为空（可先在个人资料中补充学校）", "class_school_required")
    if Class.objects.filter(name=name, school=school).exists():
        raise conflict("同校已有同名班级", "class_name_taken")

    clazz = Class.objects.create(name=name, school=school, teacher=user)
    return ClassCreatedOut(
        id=clazz.id,
        name=clazz.name,
        school=clazz.school,
        inviteCode=clazz.invite_code,
        createdAt=iso(clazz.created_at),
    )


@router.post("/workspace/classes/{class_id}/invite-code/refresh", response=ClassCreatedOut,
             summary="带班教师重置班级邀请码")
def refresh_invite_code(request, class_id: int):
    user: User = request.auth
    if user.role != UserRole.TEACHER:
        raise ApiError(403, "只有教师可以重置邀请码", "forbidden_role")
    clazz = Class.objects.filter(id=class_id).first()
    if clazz is None:
        raise not_found("班级不存在", "class_not_found")
    if clazz.teacher_id != user.id:
        raise ApiError(403, "只有带班教师可以重置该班级的邀请码", "class_not_owned")
    clazz.invite_code = Class.generate_invite_code()
    clazz.save(update_fields=["invite_code", "updated_at"])
    return ClassCreatedOut(
        id=clazz.id,
        name=clazz.name,
        school=clazz.school,
        inviteCode=clazz.invite_code,
        createdAt=iso(clazz.created_at),
    )


@router.get("/workspace/classes/{class_id}/students", response=list[StudentBriefOut],
            summary="班级学生明细（仅带班教师/管理员，行为事件数/作品数）")
def class_students(request, class_id: int):
    clazz = Class.objects.filter(id=class_id).first()
    if clazz is None:
        raise not_found("班级不存在", "class_not_found")
    # 权限口径：教师只能查看自己班级的学生；管理员可查看全部
    if request.auth.role != UserRole.ADMIN and clazz.teacher_id != request.auth.id:
        raise ApiError(403, "只能查看自己班级的学生明细", "class_not_owned")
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
