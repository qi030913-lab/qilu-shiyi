"""管理控制台·站点装修（C5）：SiteLayout 单例双 JSON 树的草稿/预览/发布/复位。

Router 级 AdminAuth，与 C2-C4 子 Router 同权。草稿保存只写 draft 并记录
变更键路径审计；发布在 services 单事务内复制 draft→published、version+1、
失效公开 60s 进程缓存，审计 detail 留存全量旧树，为日后一键回滚备料
（一期不做回滚 UI、不另建历史表）。
"""

from __future__ import annotations

from ninja import Router

from apps.accounts.services import record_audit
from apps.common.api_security import AdminAuth
from apps.siteops import services
from apps.siteops.schemas import (
    SiteLayoutConsoleOut,
    SiteLayoutDraftIn,
    SiteLayoutPublishIn,
)

router = Router(tags=["管理控制台·站点装修"], auth=AdminAuth())


def _client_ip(request) -> str | None:
    return request.META.get("REMOTE_ADDR")


@router.get("/console/site-layout", response=SiteLayoutConsoleOut,
            summary="读取装修树（草稿+已发布双树、版本号与修改人元数据）")
def console_get_site_layout(request):
    return SiteLayoutConsoleOut.from_layout(services.get_console_layout())


@router.put("/console/site-layout/draft", response=SiteLayoutConsoleOut,
            summary="整树回写草稿（白名单校验 + 缺键深合并，非法树 422 整体拒绝）")
def console_save_site_layout_draft(request, payload: SiteLayoutDraftIn):
    layout, changes = services.save_draft(request.auth, payload.tree)
    record_audit(
        request.auth, "site_layout_draft_save", "site_layout", layout.id,
        {"changedPaths": [change["path"] for change in changes], "changes": changes},
        ip=_client_ip(request),
    )
    return SiteLayoutConsoleOut.from_layout(layout)


@router.post("/console/site-layout/publish", response=SiteLayoutConsoleOut,
             summary="发布装修树（expectedVersion 乐观锁，冲突 409；单事务复制+版本+1+失效缓存）")
def console_publish_site_layout(request, payload: SiteLayoutPublishIn):
    layout, old_published = services.publish_layout(request.auth, payload.expectedVersion)
    record_audit(
        request.auth, "site_layout_publish", "site_layout", layout.id,
        {"fromVersion": payload.expectedVersion, "toVersion": layout.version,
         "oldPublished": old_published},
        ip=_client_ip(request),
    )
    return SiteLayoutConsoleOut.from_layout(layout)


@router.post("/console/site-layout/draft/reset", response=SiteLayoutConsoleOut,
             summary="弃稿复位：用已发布树回灌草稿（version 不变）")
def console_reset_site_layout_draft(request):
    layout = services.reset_draft(request.auth)
    record_audit(
        request.auth, "site_layout_draft_reset", "site_layout", layout.id,
        {"version": layout.version}, ip=_client_ip(request),
    )
    return SiteLayoutConsoleOut.from_layout(layout)
