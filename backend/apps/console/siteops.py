"""管理控制台·站点运营（C4）：公告全生命周期与 AI 运营内容。

Router 级 AdminAuth，与 C3 子 Router 同权；所有写操作落审计并主动失效
公开 60s 进程缓存。公告定时上下线字段一期只做可见集过滤，Celery beat
自动翻状态留待二期；状态切换以显式 publish/unpublish 端点为准。
"""

from __future__ import annotations

from django.db.models import Q
from ninja import Router

from apps.accounts.services import record_audit
from apps.common.api_errors import ApiError, not_found, validation
from apps.common.api_schemas import PageResult, paginate
from apps.common.api_security import AdminAuth
from apps.common.choices import AiContentKey, AnnouncementStatus
from apps.siteops import services
from apps.siteops.models import AiContentSetting, Announcement
from apps.siteops.schemas import (
    AiContentSettingOut,
    AiContentUpdateIn,
    AnnouncementCreateIn,
    AnnouncementOut,
    AnnouncementUpdateIn,
)

router = Router(tags=["管理控制台·站点运营"], auth=AdminAuth())


def _client_ip(request) -> str | None:
    return request.META.get("REMOTE_ADDR")


def _get_announcement(announcement_id: int) -> Announcement:
    announcement = Announcement.objects.filter(id=announcement_id).first()
    if announcement is None:
        raise not_found("公告不存在", "announcement_not_found")
    return announcement


def _validate_announcement_status(status: str | None) -> None:
    if status is not None and status not in AnnouncementStatus.values:
        raise ApiError(
            422, f"公告状态仅支持 {'/'.join(AnnouncementStatus.values)}", "announcement_status_invalid"
        )


def _validate_announcement_window(announcement: Announcement) -> None:
    if announcement.publish_at and announcement.expire_at and announcement.expire_at < announcement.publish_at:
        raise validation("过期时间不能早于生效时间", "announcement_date_invalid")


# ---------- 公告（6 端点） ----------
@router.get("/console/announcements", response=PageResult[AnnouncementOut],
            summary="公告分页检索（状态/关键词筛选，含草稿）")
def console_list_announcements(request, page: int = 1, pageSize: int = 10,
                               status: str | None = None, keyword: str | None = None):
    qs = Announcement.objects.select_related("author").order_by("-is_pinned", "-created_at", "-id")
    if status:
        qs = qs.filter(status=status)
    keyword = (keyword or "").strip()
    if keyword:
        qs = qs.filter(Q(title__icontains=keyword) | Q(content__icontains=keyword))
    return paginate(qs, page, pageSize, AnnouncementOut.from_announcement)


@router.post("/console/announcements", response=AnnouncementOut, summary="新建公告（默认草稿）")
def console_create_announcement(request, payload: AnnouncementCreateIn):
    title = payload.title.strip()
    content = payload.content.strip()
    if not title:
        raise validation("公告标题不能为空", "announcement_title_required")
    if not content:
        raise validation("公告正文不能为空", "announcement_content_required")
    _validate_announcement_status(payload.status)

    announcement = Announcement(
        title=title,
        content=content,
        status=payload.status,
        is_pinned=payload.isPinned,
        publish_at=payload.publishAt,
        expire_at=payload.expireAt,
        author=request.auth,
    )
    _validate_announcement_window(announcement)
    announcement.save()
    services.invalidate_public_cache()
    record_audit(request.auth, "announcement_create", "announcement", announcement.id,
                 {"title": title, "status": announcement.status}, ip=_client_ip(request))
    return AnnouncementOut.from_announcement(announcement)


@router.patch("/console/announcements/{announcement_id}", response=AnnouncementOut,
              summary="修改公告（标题/正文/状态/置顶/生效过期时间）")
def console_update_announcement(request, announcement_id: int, payload: AnnouncementUpdateIn):
    announcement = _get_announcement(announcement_id)
    data = payload.model_dump(exclude_unset=True)
    if not data:
        raise validation("没有需要更新的字段", "empty_update")

    changes: dict = {}
    if data.get("title") is not None:
        title = data["title"].strip()
        if not title:
            raise validation("公告标题不能为空", "announcement_title_required")
        if title != announcement.title:
            changes["title"] = {"from": announcement.title, "to": title}
            announcement.title = title
    if data.get("content") is not None:
        content = data["content"].strip()
        if not content:
            raise validation("公告正文不能为空", "announcement_content_required")
        if content != announcement.content:
            changes["content"] = {"from": announcement.content, "to": content}
            announcement.content = content
    if data.get("status") is not None:
        _validate_announcement_status(data["status"])
        if data["status"] != announcement.status:
            changes["status"] = {"from": announcement.status, "to": data["status"]}
            announcement.status = data["status"]
    if data.get("isPinned") is not None and data["isPinned"] != announcement.is_pinned:
        changes["isPinned"] = {"from": announcement.is_pinned, "to": data["isPinned"]}
        announcement.is_pinned = data["isPinned"]
    # 时间字段：显式传 null 即清空，字段出现就回写
    for schema_field, model_attr in (("publishAt", "publish_at"), ("expireAt", "expire_at")):
        if schema_field in data and data[schema_field] != getattr(announcement, model_attr):
            old = getattr(announcement, model_attr)
            changes[schema_field] = {
                "from": old.isoformat() if old else None,
                "to": data[schema_field].isoformat() if data[schema_field] else None,
            }
            setattr(announcement, model_attr, data[schema_field])
    _validate_announcement_window(announcement)

    if changes:
        announcement.save()
        services.invalidate_public_cache()
        record_audit(request.auth, "announcement_update", "announcement", announcement.id,
                     {"changes": changes}, ip=_client_ip(request))
    return AnnouncementOut.from_announcement(announcement)


@router.post("/console/announcements/{announcement_id}/publish", response=AnnouncementOut,
             summary="发布公告（幂等：已发布则原样返回不留审计）")
def console_publish_announcement(request, announcement_id: int):
    announcement = _get_announcement(announcement_id)
    if announcement.status != AnnouncementStatus.PUBLISHED:
        announcement.status = AnnouncementStatus.PUBLISHED
        announcement.save(update_fields=["status", "updated_at"])
        services.invalidate_public_cache()
        record_audit(request.auth, "announcement_publish", "announcement", announcement.id,
                     {"title": announcement.title}, ip=_client_ip(request))
    return AnnouncementOut.from_announcement(announcement)


@router.post("/console/announcements/{announcement_id}/unpublish", response=AnnouncementOut,
             summary="下架公告（回到草稿，幂等）")
def console_unpublish_announcement(request, announcement_id: int):
    announcement = _get_announcement(announcement_id)
    if announcement.status != AnnouncementStatus.DRAFT:
        announcement.status = AnnouncementStatus.DRAFT
        announcement.save(update_fields=["status", "updated_at"])
        services.invalidate_public_cache()
        record_audit(request.auth, "announcement_unpublish", "announcement", announcement.id,
                     {"title": announcement.title}, ip=_client_ip(request))
    return AnnouncementOut.from_announcement(announcement)


@router.delete("/console/announcements/{announcement_id}", summary="删除公告（硬删除）")
def console_delete_announcement(request, announcement_id: int):
    announcement = _get_announcement(announcement_id)
    title = announcement.title
    announcement.delete()
    services.invalidate_public_cache()
    record_audit(request.auth, "announcement_delete", "announcement", announcement_id,
                 {"title": title}, ip=_client_ip(request))
    return {"message": "公告已删除", "code": "ok"}


# ---------- AI 运营内容（2 端点） ----------
@router.get("/console/ai-content/{key}", response=AiContentSettingOut,
            summary="读取 AI 运营内容（DB 行；未播种时 404 而非回落常量）")
def console_get_ai_content(request, key: str):
    if key not in AiContentKey.values:
        raise not_found("AI 内容 key 不存在", "ai_content_key_not_found")
    setting = AiContentSetting.objects.filter(key=key).first()
    if setting is None:
        raise not_found("AI 内容尚未播种", "ai_content_key_not_found")
    return AiContentSettingOut.from_setting(setting)


@router.put("/console/ai-content/{key}", response=AiContentSettingOut,
            summary="整存 AI 运营内容（结构校验通过后全量替换 payload）")
def console_update_ai_content(request, key: str, payload: AiContentUpdateIn):
    if key not in AiContentKey.values:
        raise not_found("AI 内容 key 不存在", "ai_content_key_not_found")
    services.validate_ai_payload(key, payload.payload)

    setting, _created = AiContentSetting.objects.update_or_create(
        key=key,
        defaults={"payload": payload.payload, "updated_by": request.auth},
    )
    record_audit(request.auth, "ai_content_update", "ai_content", key,
                 {"groups": len(payload.payload)}, ip=_client_ip(request))
    return AiContentSettingOut.from_setting(setting)
