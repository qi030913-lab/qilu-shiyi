"""站点运营公开端点：公告匿名可读，?preview=1 管理员预览未发布行。

路由绝不挂 auth=（Ninja 对 auth 回调返回 None 一律 401，无法表达匿名放行）；
预览鉴权在视图内用 get_optional_user 完成：坏令牌照常 401，
无令牌或非 admin 请求预览显式 403 forbidden_role，不静默回落，
与 C5 /site/layout 的预览四态口径保持一致。
"""

from __future__ import annotations

from ninja import Router

from apps.common.api_errors import forbidden
from apps.common.api_security import get_optional_user
from apps.common.choices import UserRole
from apps.siteops import services
from apps.common.api_schemas import media_url
from apps.siteops.schemas import PublicAnnouncementOut, PublicHomeBackgroundOut

router = Router(tags=["站点运营"])


def _preview_admin_or_403(request, preview: bool) -> bool:
    """返回是否按预览态查询；preview=False 时匿名直接放行。"""
    if not preview:
        return False
    user = get_optional_user(request)  # 坏令牌在此抛 401，不会被当成匿名流量
    if user is None or user.role != UserRole.ADMIN:
        raise forbidden("预览仅管理员可用", "forbidden_role")
    return True


@router.get("/announcements", response=list[PublicAnnouncementOut],
            summary="已发布公告（置顶优先；?preview=1 管理员可预览草稿）")
def public_announcements(request, preview: bool = False):
    is_preview = _preview_admin_or_403(request, preview)
    rows = services.get_public_announcements(preview=is_preview)
    return [PublicAnnouncementOut.from_announcement(row) for row in rows]


@router.get("/site/layout", response=dict,
            summary="站点装修已发布树（?preview=1 管理员可预览草稿树）")
def public_site_layout(request, preview: bool = False):
    # 与公告同一预览四态：匿名 200 读 published；preview=1 匿名 403、
    # 学生 403、坏令牌 401、admin 200 读 draft；预览绕过 60s 进程缓存
    is_preview = _preview_admin_or_403(request, preview)
    return services.get_public_layout(preview=is_preview)


@router.get("/home-background", response=PublicHomeBackgroundOut,
            summary="首页背景配置（内置预设或管理员自定义底图，匿名可读）")
def public_home_background(request):
    bg = services.get_home_background()
    return PublicHomeBackgroundOut(
        presetKey=bg.preset_key,
        imageUrl=media_url(bg.image.file) if bg.image else None,
    )
