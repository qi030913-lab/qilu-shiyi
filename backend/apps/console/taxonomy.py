"""管理控制台·分类词表治理：分类/标签/专题的增改与启停、排序。

公开 /categories、/tags 只输出 is_active 且被可见条目使用的词；
本模块面向运营展示全量词及使用计数，所有写操作落审计。
Tag 模型无 is_active/sort_order 字段，标签治理仅支持改名。
"""

from __future__ import annotations

from django.db.models import Count
from ninja import Router

from apps.accounts.services import record_audit
from apps.common.api_errors import ApiError, conflict, not_found, validation
from apps.common.api_security import AdminAuth
from apps.common.choices import EntryStatus
from apps.console.schemas import (
    CategoryCreateIn,
    CategoryUpdateIn,
    ConsoleCategoryOut,
    ConsoleTagOut,
    ConsoleTopicOut,
    TagCreateIn,
    TagUpdateIn,
    TopicCreateIn,
    TopicUpdateIn,
)
from apps.entries.models import Entry, EntryTag, EntryTopic
from apps.media.models import Media
from apps.taxonomy.models import Category, Tag, Topic

router = Router(tags=["管理控制台·分类词表"], auth=AdminAuth())

VISIBLE_STATUSES = (EntryStatus.PUBLISHED, EntryStatus.FEATURED)


def _client_ip(request) -> str | None:
    return request.META.get("REMOTE_ADDR")


def _resolve_media(media_id: int | None) -> Media | None:
    if media_id is None:
        return None
    media = Media.objects.filter(id=media_id).first()
    if media is None:
        raise ApiError(422, f"图片媒体不存在：{media_id}", "media_not_found")
    return media


def _visible_category_counts() -> dict:
    rows = (
        Entry.objects.filter(status__in=VISIBLE_STATUSES, deleted_at__isnull=True)
        .values("category_id")
        .annotate(n=Count("id"))
    )
    return {row["category_id"]: row["n"] for row in rows}


def _visible_topic_counts() -> dict:
    rows = (
        EntryTopic.objects.filter(
            entry__status__in=VISIBLE_STATUSES, entry__deleted_at__isnull=True
        )
        .values("topic_id")
        .annotate(n=Count("id"))
    )
    return {row["topic_id"]: row["n"] for row in rows}


# ---------- 分类 ----------
@router.get("/console/categories", response=list[ConsoleCategoryOut],
            summary="全量分类（含停用，带可见条目计数）")
def console_list_categories(request):
    counts = _visible_category_counts()
    return [
        ConsoleCategoryOut.from_category(category, counts.get(category.key, 0))
        for category in Category.objects.select_related("cover").order_by("sort_order", "key")
    ]


@router.post("/console/categories", response=ConsoleCategoryOut, summary="新建分类")
def console_create_category(request, payload: CategoryCreateIn):
    key = payload.key.strip()
    label = payload.label.strip()
    if not key:
        raise validation("分类键不能为空", "category_key_required")
    if not label:
        raise validation("分类名不能为空", "category_label_required")
    if Category.objects.filter(key=key).exists():
        raise conflict(f"分类键已存在：{key}", "category_key_exists")
    if Category.objects.filter(label=label).exists():
        raise conflict(f"分类名已存在：{label}", "category_label_exists")
    parent = None
    if payload.parentKey:
        parent = Category.objects.filter(key=payload.parentKey).first()
        if parent is None:
            raise ApiError(422, f"父分类不存在：{payload.parentKey}", "unknown_parent_category")

    category = Category.objects.create(
        key=key,
        label=label,
        subtitle=(payload.subtitle or "").strip(),
        parent=parent,
        sort_order=payload.sortOrder,
    )
    record_audit(request.auth, "category_create", "category", category.key,
                 {"label": label}, ip=_client_ip(request))
    return ConsoleCategoryOut.from_category(category, 0)


@router.patch("/console/categories/{key}", response=ConsoleCategoryOut, summary="修改分类（改名/描述/封面/启停/排序/父级）")
def console_update_category(request, key: str, payload: CategoryUpdateIn):
    category = Category.objects.select_related("cover").filter(key=key).first()
    if category is None:
        raise not_found("分类不存在", "category_not_found")
    data = payload.model_dump(exclude_unset=True)
    if not data:
        raise validation("没有需要更新的字段", "empty_update")

    changes: dict = {}
    if data.get("label") is not None:
        label = data["label"].strip()
        if not label:
            raise validation("分类名不能为空", "category_label_required")
        if Category.objects.filter(label=label).exclude(key=category.key).exists():
            raise conflict(f"分类名已存在：{label}", "category_label_exists")
        if label != category.label:
            changes["label"] = {"from": category.label, "to": label}
            category.label = label
    if "subtitle" in data and data["subtitle"] is not None:
        subtitle = data["subtitle"].strip()
        if subtitle != category.subtitle:
            changes["subtitle"] = {"from": category.subtitle, "to": subtitle}
            category.subtitle = subtitle
    if "coverImageId" in data:
        cover = _resolve_media(data["coverImageId"])
        new_cover_id = cover.id if cover else None
        if new_cover_id != category.cover_id:
            changes["coverImageId"] = {"from": category.cover_id, "to": new_cover_id}
            category.cover = cover
    if "sortOrder" in data and data["sortOrder"] is not None and data["sortOrder"] != category.sort_order:
        changes["sortOrder"] = {"from": category.sort_order, "to": data["sortOrder"]}
        category.sort_order = data["sortOrder"]
    if "isActive" in data and data["isActive"] is not None and data["isActive"] != category.is_active:
        changes["isActive"] = {"from": category.is_active, "to": data["isActive"]}
        category.is_active = data["isActive"]
    if "parentKey" in data:
        parent_key = data["parentKey"]
        if parent_key is not None:
            if parent_key == category.key:
                raise validation("分类不能挂到自己名下", "category_parent_self")
            parent = Category.objects.filter(key=parent_key).first()
            if parent is None:
                raise ApiError(422, f"父分类不存在：{parent_key}", "unknown_parent_category")
        else:
            parent = None
        if (parent.key if parent else None) != category.parent_id:
            changes["parentKey"] = {"from": category.parent_id, "to": parent_key}
            category.parent = parent

    if changes:
        category.save()
        record_audit(request.auth, "category_update", "category", category.key,
                     {"changes": changes}, ip=_client_ip(request))
    counts = _visible_category_counts()
    return ConsoleCategoryOut.from_category(category, counts.get(category.key, 0))


# ---------- 标签 ----------
@router.get("/console/tags", response=list[ConsoleTagOut], summary="全量标签（含使用计数）")
def console_list_tags(request):
    rows = (
        EntryTag.objects.filter(entry__deleted_at__isnull=True)
        .values("tag_id")
        .annotate(n=Count("id"))
    )
    usage = {row["tag_id"]: row["n"] for row in rows}
    return [ConsoleTagOut.from_tag(tag, usage.get(tag.id, 0)) for tag in Tag.objects.all()]


@router.post("/console/tags", response=ConsoleTagOut, summary="新建标签")
def console_create_tag(request, payload: TagCreateIn):
    name = payload.name.strip()
    if not name:
        raise validation("标签名不能为空", "tag_name_required")
    if Tag.objects.filter(name=name).exists():
        raise conflict(f"标签已存在：{name}", "tag_exists")
    tag = Tag.objects.create(name=name)
    record_audit(request.auth, "tag_create", "tag", tag.id, {"name": name}, ip=_client_ip(request))
    return ConsoleTagOut.from_tag(tag, 0)


@router.patch("/console/tags/{tag_id}", response=ConsoleTagOut, summary="标签改名（M2M 关联随主键保持）")
def console_update_tag(request, tag_id: int, payload: TagUpdateIn):
    tag = Tag.objects.filter(id=tag_id).first()
    if tag is None:
        raise not_found("标签不存在", "tag_not_found")
    name = payload.name.strip()
    if not name:
        raise validation("标签名不能为空", "tag_name_required")
    if Tag.objects.filter(name=name).exclude(id=tag.id).exists():
        raise conflict(f"标签已存在：{name}", "tag_exists")
    if name != tag.name:
        old_name = tag.name
        tag.name = name
        tag.save(update_fields=["name", "updated_at"])
        record_audit(request.auth, "tag_update", "tag", tag.id,
                     {"changes": {"name": {"from": old_name, "to": name}}}, ip=_client_ip(request))
    usage = EntryTag.objects.filter(tag=tag, entry__deleted_at__isnull=True).count()
    return ConsoleTagOut.from_tag(tag, usage)


# ---------- 专题 ----------
@router.get("/console/topics", response=list[ConsoleTopicOut], summary="全量专题（含停用）")
def console_list_topics(request):
    counts = _visible_topic_counts()
    return [
        ConsoleTopicOut.from_topic(topic, counts.get(topic.key, 0))
        for topic in Topic.objects.all().order_by("sort_order", "key")
    ]


@router.post("/console/topics", response=ConsoleTopicOut, summary="新建专题")
def console_create_topic(request, payload: TopicCreateIn):
    key = payload.key.strip()
    label = payload.label.strip()
    if not key:
        raise validation("专题键不能为空", "topic_key_required")
    if not label:
        raise validation("专题名不能为空", "topic_label_required")
    if Topic.objects.filter(key=key).exists():
        raise conflict(f"专题键已存在：{key}", "topic_key_exists")
    topic = Topic.objects.create(key=key, label=label, sort_order=payload.sortOrder)
    record_audit(request.auth, "topic_create", "topic", topic.key, {"label": label},
                 ip=_client_ip(request))
    return ConsoleTopicOut.from_topic(topic, 0)


@router.patch("/console/topics/{key}", response=ConsoleTopicOut, summary="修改专题（改名/启停/排序）")
def console_update_topic(request, key: str, payload: TopicUpdateIn):
    topic = Topic.objects.filter(key=key).first()
    if topic is None:
        raise not_found("专题不存在", "topic_not_found")
    data = payload.model_dump(exclude_unset=True)
    if not data:
        raise validation("没有需要更新的字段", "empty_update")

    changes: dict = {}
    if data.get("label") is not None:
        label = data["label"].strip()
        if not label:
            raise validation("专题名不能为空", "topic_label_required")
        if label != topic.label:
            changes["label"] = {"from": topic.label, "to": label}
            topic.label = label
    if "sortOrder" in data and data["sortOrder"] is not None and data["sortOrder"] != topic.sort_order:
        changes["sortOrder"] = {"from": topic.sort_order, "to": data["sortOrder"]}
        topic.sort_order = data["sortOrder"]
    if "isActive" in data and data["isActive"] is not None and data["isActive"] != topic.is_active:
        changes["isActive"] = {"from": topic.is_active, "to": data["isActive"]}
        topic.is_active = data["isActive"]

    if changes:
        topic.save()
        record_audit(request.auth, "topic_update", "topic", topic.key, {"changes": changes},
                     ip=_client_ip(request))
    counts = _visible_topic_counts()
    return ConsoleTopicOut.from_topic(topic, counts.get(topic.key, 0))
