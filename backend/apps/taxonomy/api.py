"""分类与标签接口。"""

from __future__ import annotations

from django.db.models import Count
from ninja import Router

from apps.common.api_schemas import media_url
from apps.common.choices import VISIBLE_ENTRY_STATUSES as VISIBLE_STATUSES
from apps.entries.models import Entry
from apps.taxonomy.models import Category, Tag, Topic
from apps.taxonomy.schemas import CategoryOut, TagOut, TopicOut

router = Router(tags=["分类词表"])



@router.get("/categories", response=list[CategoryOut], summary="七大分类（带副标与可见条目计数）")
def list_categories(request):
    counts = {
        row["category_id"]: row["n"]
        for row in (
            Entry.objects.filter(status__in=VISIBLE_STATUSES, deleted_at__isnull=True)
            .values("category_id")
            .annotate(n=Count("id"))
        )
    }
    return [
        {
            "key": c.key,
            "label": c.label,
            "subtitle": c.subtitle,
            "coverUrl": media_url(c.cover.file) if c.cover else None,
            "count": counts.get(c.key, 0),
        }
        for c in Category.objects.select_related("cover").filter(is_active=True)
        .order_by("sort_order", "key")
    ]


@router.get("/topics", response=list[TopicOut], summary="横向专题词表（黄河/运河/红色，供首页专题 chip 与 topicKey 过滤）")
def list_topics(request):
    return [
        {"key": t.key, "label": t.label, "sortOrder": t.sort_order}
        for t in Topic.objects.filter(is_active=True).order_by("sort_order", "key")
    ]


@router.get("/tags", response=list[TagOut], summary="高频标签")
def list_tags(request):
    # 只输出被可见条目实际使用的标签，按热度倒序限 100
    tags = (
        Tag.objects.filter(entry_tags__entry__status__in=VISIBLE_STATUSES)
        .annotate(n=Count("id"))
        .order_by("-n", "name")[:100]
    )
    return [{"id": t.id, "name": t.name} for t in tags]
