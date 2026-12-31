"""条目域领域服务：精选状态机等跨 Router 复用的写操作。

workspace（教师台）与 console（管理控制台）各自只保留薄路由，
状态守卫、落库、审计、通知的口径统一收口在本模块，教师侧行为零变化。
"""

from __future__ import annotations

from apps.accounts.services import notify, record_audit
from apps.common.api_errors import conflict
from apps.common.api_schemas import iso
from apps.common.choices import EntryStatus

# 作品可操作精选的状态口径与工作台 VISIBLE_WORK 保持一致
_FEATUREABLE_WORK_STATUS = (EntryStatus.PUBLISHED, EntryStatus.FEATURED)


def set_entry_featured(entry, featured: bool, actor):
    """条目精选/取消精选：仅 published→featured、featured→published 两条合法迁移。"""
    if featured:
        if entry.status != EntryStatus.PUBLISHED:
            raise conflict("仅已发布条目可设为精选", "entry_not_featureable")
        entry.status = EntryStatus.FEATURED
    else:
        if entry.status != EntryStatus.FEATURED:
            raise conflict("该条目当前不是精选状态", "entry_not_featured")
        entry.status = EntryStatus.PUBLISHED
    entry.save(update_fields=["status", "updated_at"])
    record_audit(
        actor,
        "feature_entry" if featured else "unfeature_entry",
        "entry",
        entry.id,
        {"featured": featured},
    )
    notify(
        entry.author,
        "review",
        f"条目《{entry.title}》已被设为精选" if featured else f"条目《{entry.title}》已取消精选",
        link=f"/entries/{entry.id}",
    )
    return entry


def set_work_featured(work, featured: bool, actor):
    """作品精选/取消精选：featured 标记与 status 同口径翻转，前台两处筛选都能命中。"""
    if work.status not in _FEATUREABLE_WORK_STATUS:
        raise conflict("仅已发布作品可设为精选", "work_not_featureable")
    work.featured = featured
    work.status = EntryStatus.FEATURED if featured else EntryStatus.PUBLISHED
    work.save(update_fields=["featured", "status", "updated_at"])
    record_audit(
        actor,
        "feature_work" if featured else "unfeature_work",
        "work",
        work.id,
        {"featured": featured},
    )
    notify(
        work.author,
        "review",
        f"作品《{work.title}》已被设为精选" if featured else f"作品《{work.title}》已取消精选",
        link="/works",
    )
    return work


def claim_out(claim) -> dict:
    """认领序列化基础口径（学生侧 ClaimOut）；教师审批侧在此基础上补 handledAt。"""
    return {
        "id": claim.id,
        "entryId": claim.entry_id,
        "entryTitle": claim.entry.title,
        "claimantName": claim.claimant_name,
        "reason": claim.reason,
        "status": claim.status,
        "createdAt": iso(claim.created_at),
    }
