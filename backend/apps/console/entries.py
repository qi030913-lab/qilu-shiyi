"""管理控制台·条目治理：全状态检索、管理员直编、软删恢复、策展评语、人工关系边。

Router 级 AdminAuth，与 console/api.py 主路由同权，以 add_router 嵌套挂载；
所有写操作经 record_audit 留痕，直编 detail 存 before/after 摘要。
规则关系边（related/similar）归 seed_relations 所有，本模块只承接 continuation/origin。
"""

from __future__ import annotations

from django.db import transaction
from django.db.models import Q
from ninja import Router

from apps.accounts.services import record_audit
from apps.common.api_errors import ApiError, conflict, not_found, validation
from apps.common.api_schemas import PageResult, paginate
from apps.common.api_security import AdminAuth
from apps.common.choices import EntryStatus
from apps.console.schemas import (
    ConsoleCurationReviewOut,
    ConsoleEntryOut,
    ConsoleEntryUpdateIn,
    ConsoleRelationOut,
    CurationReviewIn,
    RelationCreateIn,
)
from apps.curation.models import CurationReview
from apps.entries.api import _attach_entry_media
from apps.entries.models import Entry, EntryRelation, EntryTag
from apps.taxonomy.models import Category, Tag

router = Router(tags=["管理控制台·条目治理"], auth=AdminAuth())

# 人工可编目的关系类型；related/similar 由规则种子拥有，禁止控制台增删
MANUAL_RELATION_TYPES = ("continuation", "origin")
SEED_OWNED_RELATION_TYPES = ("related", "similar")
MAX_TAGS_PER_ENTRY = 10


def _client_ip(request) -> str | None:
    return request.META.get("REMOTE_ADDR")


def _get_any_entry(entry_id: int) -> Entry | None:
    """治理视角：不过滤软删，软删行也要能在控制台检索与恢复。"""
    return (
        Entry.objects.filter(id=entry_id)
        .select_related("category", "region")
        .prefetch_related("entry_tags__tag")
        .first()
    )


# ---------- 全状态检索 ----------
@router.get("/console/entries", response=PageResult[ConsoleEntryOut],
            summary="条目治理分页检索（含 draft/pending/rejected，可选含软删）")
def console_entries(request, page: int = 1, pageSize: int = 10, keyword: str | None = None,
                    categoryKey: str | None = None, status: str | None = None,
                    includeDeleted: bool = False):
    qs = Entry.objects.select_related("category", "region").prefetch_related("entry_tags__tag")
    if not includeDeleted:
        qs = qs.filter(deleted_at__isnull=True)
    if status:
        if status not in EntryStatus.values:
            raise validation(f"未知条目状态：{status}", "unknown_status")
        qs = qs.filter(status=status)
    if categoryKey:
        qs = qs.filter(category_id=categoryKey)
    keyword = (keyword or "").strip()
    if keyword:
        qs = qs.filter(
            Q(title__icontains=keyword) | Q(summary__icontains=keyword) | Q(author_name__icontains=keyword)
        )
    qs = qs.order_by("-updated_at", "-id")
    return paginate(qs, page, pageSize, ConsoleEntryOut.from_entry)


# ---------- 管理员直编 ----------
@router.patch("/console/entries/{entry_id}", response=ConsoleEntryOut, summary="管理员直编条目（审计 before/after）")
def console_update_entry(request, entry_id: int, payload: ConsoleEntryUpdateIn):
    entry = _get_any_entry(entry_id)
    if entry is None:
        raise not_found("条目不存在", "entry_not_found")
    if entry.deleted_at is not None:
        raise conflict("条目已删除，请先恢复后再编辑", "entry_deleted")

    data = payload.model_dump(exclude_unset=True)
    if not data:
        raise validation("没有需要更新的字段", "empty_update")

    admin = request.auth
    changes: dict = {}
    update_fields: list[str] = []

    for field in ("title", "summary", "content"):
        if field in data and data[field] is not None:
            new_value = data[field].strip()
            if not new_value:
                raise validation(f"{field} 不能为空", "field_required")
            old_value = getattr(entry, field)
            if new_value != old_value:
                changes[field] = {"from": old_value, "to": new_value}
                setattr(entry, field, new_value)
                update_fields.append(field)

    if data.get("categoryKey") is not None:
        category = Category.objects.filter(key=data["categoryKey"]).first()
        if category is None:
            raise ApiError(422, f"未知分类：{data['categoryKey']}", "unknown_category")
        if category.key != entry.category_id:
            changes["categoryKey"] = {"from": entry.category_id, "to": category.key}
            entry.category = category
            update_fields.append("category")

    with transaction.atomic():
        if data.get("tags") is not None:
            # 全量替换：去重保序、限 10 枚，与学生投稿口径一致
            names = list(dict.fromkeys(name.strip() for name in data["tags"] if name.strip()))[:MAX_TAGS_PER_ENTRY]
            old_names = list(entry.entry_tags.values_list("tag__name", flat=True))
            if names != old_names:
                new_tags = [Tag.objects.get_or_create(name=name)[0] for name in names]
                EntryTag.objects.filter(entry=entry).exclude(tag__in=new_tags).delete()
                existing = set(entry.entry_tags.values_list("tag_id", flat=True))
                for tag in new_tags:
                    if tag.id not in existing:
                        EntryTag.objects.create(entry=entry, tag=tag)
                changes["tags"] = {"from": old_names, "to": names}

        if update_fields:
            entry.save(update_fields=[*update_fields, "updated_at"])
        # 媒体为追加挂载：复用投稿链路的未知 id/超量/归属校验，管理员可代挂任意素材
        if data.get("mediaIds"):
            _attach_entry_media(entry, admin, data["mediaIds"])
        if changes:
            record_audit(admin, "entry_update", "entry", entry.id, {"changes": changes}, ip=_client_ip(request))

    entry.refresh_from_db()
    return ConsoleEntryOut.from_entry(_get_any_entry(entry.id))


# ---------- 软删除 / 恢复 ----------
@router.post("/console/entries/{entry_id}/soft-delete", response=ConsoleEntryOut, summary="软删除条目")
def console_soft_delete_entry(request, entry_id: int):
    entry = Entry.objects.filter(id=entry_id).first()
    if entry is None:
        raise not_found("条目不存在", "entry_not_found")
    if entry.deleted_at is not None:
        raise conflict("条目已处于删除状态", "entry_already_deleted")
    entry.soft_delete()
    record_audit(request.auth, "entry_soft_delete", "entry", entry.id, {"title": entry.title},
                 ip=_client_ip(request))
    return ConsoleEntryOut.from_entry(_get_any_entry(entry.id))


@router.post("/console/entries/{entry_id}/restore", response=ConsoleEntryOut, summary="恢复软删条目")
def console_restore_entry(request, entry_id: int):
    entry = Entry.objects.filter(id=entry_id).first()
    if entry is None:
        raise not_found("条目不存在", "entry_not_found")
    if entry.deleted_at is None:
        raise conflict("条目未删除，无需恢复", "entry_not_deleted")
    entry.deleted_at = None
    entry.save(update_fields=["deleted_at", "updated_at"])
    record_audit(request.auth, "entry_restore", "entry", entry.id, {"title": entry.title},
                 ip=_client_ip(request))
    return ConsoleEntryOut.from_entry(_get_any_entry(entry.id))


# ---------- 策展评语 ----------
@router.post("/console/entries/{entry_id}/reviews", response=ConsoleCurationReviewOut,
             summary="写入/更新条目策展评语（同一管理员每条目唯一）")
def console_upsert_review(request, entry_id: int, payload: CurationReviewIn):
    entry = Entry.objects.filter(id=entry_id).first()
    if entry is None:
        raise not_found("条目不存在", "entry_not_found")
    content = payload.content.strip()
    if not content:
        raise validation("评语内容不能为空", "review_content_required")

    admin = request.auth
    review, created = CurationReview.objects.update_or_create(
        entry=entry,
        teacher=admin,
        defaults={
            "teacher_name": admin.display_name or admin.username,
            "content": content,
            "rating": payload.rating,
            "is_published": payload.isPublished,
        },
    )
    record_audit(
        admin, "curation_review_write", "review", review.id,
        {"entryId": entry.id, "created": created, "isPublished": payload.isPublished},
        ip=_client_ip(request),
    )
    return ConsoleCurationReviewOut.from_review(review)


# ---------- 人工关系边 ----------
@router.get("/console/relations", response=list[ConsoleRelationOut],
            summary="关系边列表（可按起点条目过滤，含规则边）")
def console_list_relations(request, entryId: int | None = None):
    qs = EntryRelation.objects.select_related("from_entry", "to_entry").order_by("-id")
    if entryId is not None:
        qs = qs.filter(from_entry_id=entryId)
    return [ConsoleRelationOut.from_relation(rel) for rel in qs]


@router.post("/console/relations", response=ConsoleRelationOut, summary="新增人工关系边（continuation/origin）")
def console_create_relation(request, payload: RelationCreateIn):
    if payload.relationType not in MANUAL_RELATION_TYPES:
        raise ApiError(
            422,
            "控制台仅可编目 continuation/origin 人工边，related/similar 由规则种子维护",
            "relation_type_not_allowed",
        )
    source = Entry.objects.filter(id=payload.fromEntryId, deleted_at__isnull=True).first()
    if source is None:
        raise ApiError(422, f"起点条目不存在：{payload.fromEntryId}", "from_entry_not_found")
    target = Entry.objects.filter(id=payload.toEntryId, deleted_at__isnull=True).first()
    if target is None:
        raise ApiError(422, f"终点条目不存在：{payload.toEntryId}", "to_entry_not_found")
    if source.id == target.id:
        raise validation("关系边的起点与终点不能是同一条目", "relation_self_loop")
    if EntryRelation.objects.filter(
        from_entry=source, to_entry=target, relation_type=payload.relationType
    ).exists():
        raise conflict("同类型关系边已存在", "relation_exists")

    relation = EntryRelation.objects.create(
        from_entry=source,
        to_entry=target,
        relation_type=payload.relationType,
        weight=payload.weight,
    )
    record_audit(
        request.auth, "relation_create", "entry", source.id,
        {"relationId": relation.id, "toEntryId": target.id, "relationType": relation.relation_type},
        ip=_client_ip(request),
    )
    return ConsoleRelationOut.from_relation(relation)


@router.delete("/console/relations/{relation_id}", summary="删除人工关系边")
def console_delete_relation(request, relation_id: int):
    relation = EntryRelation.objects.select_related("from_entry").filter(id=relation_id).first()
    if relation is None:
        raise not_found("关系边不存在", "relation_not_found")
    if relation.relation_type in SEED_OWNED_RELATION_TYPES:
        raise conflict("规则生成的关系边归种子任务所有，控制台不可删除", "relation_seed_owned")

    detail = {
        "fromEntryId": relation.from_entry_id,
        "toEntryId": relation.to_entry_id,
        "relationType": relation.relation_type,
    }
    relation.delete()
    record_audit(request.auth, "relation_delete", "entry", relation.from_entry_id, detail,
                 ip=_client_ip(request))
    return {"message": "关系边已删除", "code": "ok"}
