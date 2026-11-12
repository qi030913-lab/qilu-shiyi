"""学生作品接口与作品页六指标（真实表聚合）。"""

from __future__ import annotations

from django.db.models import Sum
from ninja import Router

from apps.accounts.models import User
from apps.common.api_schemas import PageResult, paginate
from apps.common.choices import EntryStatus, WorkType
from apps.curation.models import CurationReview
from apps.entries.models import Claim
from apps.interaction.models import Comment, Favorite
from apps.stats.schemas import PlatformStat
from apps.works.models import Work
from apps.works.schemas import WorkOut

router = Router(tags=["学生作品"])

VISIBLE_WORK_STATUSES = (EntryStatus.PUBLISHED, EntryStatus.FEATURED)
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
