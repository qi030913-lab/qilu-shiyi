"""管理控制台·首页背景运营：内置水墨预设切换与自定义底图上传。

单例配置（HomeBackground#1），无草稿/发布两态：PATCH 保存即前台生效。
所有写操作落 AuditLog，静态内置图由前端打包、自定义图复用 media.Media。
"""

from __future__ import annotations

from ninja import Router

from apps.accounts.services import record_audit
from apps.common.api_errors import ApiError, validation
from apps.common.api_security import AdminAuth
from apps.common.choices import HomeBackgroundPreset
from apps.media.models import Media
from apps.siteops import services
from apps.siteops.schemas import ConsoleHomeBackgroundOut, HomeBackgroundUpdateIn

router = Router(tags=["管理控制台·首页背景"], auth=AdminAuth())


@router.get("/console/home-background", response=ConsoleHomeBackgroundOut,
            summary="读取首页背景当前配置")
def console_get_home_background(request):
    return ConsoleHomeBackgroundOut.from_background(services.get_home_background())


@router.patch("/console/home-background", response=ConsoleHomeBackgroundOut,
              summary="切换首页背景（内置预设或上传自定义底图）")
def console_update_home_background(request, payload: HomeBackgroundUpdateIn):
    data = payload.model_dump(exclude_unset=True)
    if not data:
        raise validation("没有需要更新的字段", "empty_update")

    bg = services.get_home_background()
    old_preset = bg.preset_key
    old_image_id = bg.image_id

    preset = data.get("presetKey")
    if preset is not None and preset not in HomeBackgroundPreset.values:
        raise ApiError(
            422,
            f"首页背景预设仅支持 {'/'.join(HomeBackgroundPreset.values)}",
            "home_background_preset_invalid",
        )

    has_image_field = "imageId" in data
    image_id = data.get("imageId")
    if has_image_field and image_id is not None:
        media = Media.objects.filter(id=image_id).first()
        if media is None:
            raise ApiError(422, f"图片媒体不存在：{image_id}", "media_not_found")

    # 预设与图片的关系：内置预设清空 image；custom 或非空 imageId 则切换为 custom；
    # 显式清空 imageId 则回落到默认「青绿山海」。
    if preset is not None and preset != HomeBackgroundPreset.CUSTOM:
        new_preset = preset
        new_image_id = None
    elif has_image_field and image_id is None and preset is None:
        new_preset = HomeBackgroundPreset.BLUE_SEA
        new_image_id = None
    else:
        new_image_id = image_id if has_image_field else bg.image_id
        if new_image_id is None:
            raise ApiError(422, "自定义背景必须上传图片", "home_background_image_required")
        new_preset = HomeBackgroundPreset.CUSTOM

    changes: dict = {}
    if new_preset != old_preset:
        changes["presetKey"] = {"from": old_preset, "to": new_preset}
    if new_image_id != old_image_id:
        changes["imageId"] = {"from": old_image_id, "to": new_image_id}

    if changes:
        bg.preset_key = new_preset
        bg.image_id = new_image_id
        bg.updated_by = request.auth
        bg.save()
        record_audit(
            request.auth, "home_background_update", "home_background", bg.pk,
            {"changes": changes}, ip=request.META.get("REMOTE_ADDR"),
        )
    return ConsoleHomeBackgroundOut.from_background(bg)
