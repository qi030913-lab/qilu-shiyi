"""学生作品接口与作品页六指标（真实表聚合）。"""

from __future__ import annotations

from django.db import transaction
from django.db.models import F, Sum
from ninja import Router

from apps.accounts.models import ClassStudent, User
from apps.common.api_errors import ApiError, forbidden, not_found
from apps.common.api_schemas import PageResult, iso, paginate
from apps.common.api_security import BearerAuth
from apps.common.choices import VISIBLE_WORK_STATUSES, EntryStatus, ReviewTargetType, WorkType
from apps.curation.models import CurationReview
from apps.entries.models import Claim
from apps.interaction.models import Comment, Favorite
from apps.media.models import Media, WorkMedia
from apps.reviews.models import ReviewTask
from apps.stats.schemas import PlatformStat
from apps.works.models import Work
from apps.works.schemas import WorkCreateIn, WorkCreateOut, WorkDetailOut, WorkOut

router = Router(tags=["学生作品"])

MAX_WORK_MEDIA = 6


def require_student_class_membership(user: User) -> None:
    """发布门槛：学生必须已入班才能投稿作品；教师/管理员不受限。"""
    if user.role == "student" and not ClassStudent.objects.filter(student=user).exists():
        raise ApiError(422, "请先加入班级后再发布作品（在学生工作台凭邀请码入班）", "class_required")

WORK_TYPE_LABELS = {
    WorkType.IMAGE_TEXT: "图文",
    WorkType.VIDEO: "视频",
    WorkType.AUDIO: "音频",
    WorkType.INTERACTIVE: "交互",
    WorkType.AI: "AI 创作",
}


def _works_queryset():
    return (
        Work.objects.filter(status__in=VISIBLE_WORK_STATUSES, deleted_at__isnull=True)
        .select_related("author")
        .prefetch_related("media_list__media")
    )


@router.get("/works", response=PageResult[WorkOut], summary="学生作品分页/筛选")
def list_works(
    request,
    page: int = 1,
    pageSize: int = 9,
    featured: str | None = None,
    workType: str | None = None,
):
    qs = _works_queryset()
    if featured == "true":
        qs = qs.filter(featured=True)
    if workType:
        qs = qs.filter(work_type=workType)
    qs = qs.order_by("-featured", "-created_at")
    return paginate(qs, page, pageSize, WorkOut.from_work)


def _attach_work_media(work: Work, user: User, media_ids: list[int]) -> None:
    """按序挂载已上传素材，首张非低清图作封面；未知/非本人/超量显式 4xx。"""
    if not media_ids:
        return
    media_ids = list(dict.fromkeys(media_ids))
    if len(media_ids) > MAX_WORK_MEDIA:
        raise ApiError(422, f"单个作品最多挂载 {MAX_WORK_MEDIA} 张图片", "too_many_media")
    media_map = {m.id: m for m in Media.objects.filter(id__in=media_ids)}
    missing = [mid for mid in media_ids if mid not in media_map]
    if missing:
        raise ApiError(422, f"媒体素材不存在：{missing}", "media_not_found")
    if user.role not in ("teacher", "admin"):
        foreign = [mid for mid in media_ids if media_map[mid].uploader_id not in (user.id, None)]
        if foreign:
            raise forbidden("只能挂载本人上传的图片素材", "media_not_owned")
    cover_id = next((mid for mid in media_ids if not media_map[mid].is_low_quality), None)
    for order, mid in enumerate(media_ids):
        WorkMedia.objects.get_or_create(
            work=work,
            media=media_map[mid],
            defaults={"sort_order": order, "is_cover": mid == cover_id, "caption": ""},
        )


@router.post("/works", response=WorkCreateOut, auth=BearerAuth(), summary="学生/教师投稿作品（落 pending 待审）")
def create_work(request, payload: WorkCreateIn):
    if payload.workType not in WorkType.values:
        raise ApiError(422, f"未知作品类型：{payload.workType}", "unknown_work_type")
    user: User = request.auth
    if user.role not in ("student", "teacher", "admin"):
        raise forbidden("当前角色不能投稿作品", "forbidden_role")
    require_student_class_membership(user)
    with transaction.atomic():
        work = Work.objects.create(
            title=payload.title.strip(),
            work_type=payload.workType,
            author=user,
            author_name=user.display_name or user.username,
            school=user.school,
            class_name=user.class_name,
            summary=payload.summary.strip(),
            content=payload.content.strip(),
            status=EntryStatus.PENDING,
            source_course=payload.sourceCourse.strip(),
        )
        _attach_work_media(work, user, payload.mediaIds)
        ReviewTask.objects.create(
            target_type=ReviewTargetType.WORK,
            target_id=work.id,
            submitted_by=user,
            reason="",
        )
    return WorkCreateOut(id=work.id, status=work.status, createdAt=iso(work.created_at))


def _format_count(value: int) -> str:
    """看板数字口径：过万折「万」，否则千分位。"""
    if value >= 10000:
        return f"{value / 10000:.1f}万"
    return f"{value:,}"


@router.get("/works/stats", response=list[PlatformStat], summary="作品页六指标")
def works_stats(request):
    works = _works_queryset()
    views = works.aggregate(total=Sum("view_count"))["total"] or 0
    continuations = Comment.objects.filter(type="continuation").count() + Claim.objects.count()
    return [
        {"key": "students", "label": "学生参与", "value": str(User.objects.filter(role="student").count()),
         "sub": "实名注册学生账号"},
        {"key": "works", "label": "优秀作品", "value": str(works.count()), "sub": "图文·视频·音频·交互"},
        {"key": "views", "label": "作品总浏览", "value": _format_count(views), "sub": "被更多人看见"},
        {"key": "favorites", "label": "总收藏", "value": _format_count(Favorite.objects.count()),
         "sub": "家乡的故事被珍藏"},
        {"key": "citations", "label": "引用使用", "value": str(CurationReview.objects.count()),
         "sub": "教师策展评语与研究引用"},
        {"key": "coop", "label": "续写合作", "value": str(continuations), "sub": "跨学校·跨地域·共创"},
    ]


@router.get("/works/{work_id}", response=WorkDetailOut, summary="作品详情（公开，浏览数 +1）")
def work_detail(request, work_id: int):
    work = _works_queryset().filter(id=work_id).first()
    if work is None:
        raise not_found("作品不存在或未公开", "work_not_found")
    # 浏览数原子自增，避免并发读改写丢失计数
    Work.objects.filter(id=work_id).update(view_count=F("view_count") + 1)
    detail = WorkDetailOut.from_work(work)
    detail.viewCount += 1
    return detail
