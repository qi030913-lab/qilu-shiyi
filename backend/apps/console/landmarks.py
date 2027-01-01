"""管理控制台·地图组件运营：城市代表图标（地图点景插画）的增改删查。

前台首页、文化地图、学生作品页与条目详情迷你地图共用同一份地标配置：
- 每个城市可配多条记录，但「同一端启用态」仅允许一个图标（桌面端 / 移动端各自独立占位），
  防止两张插画压在同一城市质心上；
- 图标来源二选一：preset_key 选内置图库，或 image 上传自定义图（image 优先）；
- 所有写操作落审计日志，公开接口 /regions/landmarks 只输出启用记录。
"""

from __future__ import annotations

from ninja import Router

from apps.accounts.services import record_audit
from apps.common.api_errors import ApiError, not_found, validation
from apps.common.api_security import AdminAuth
from apps.common.choices import RegionLevel
from apps.console.schemas import (
    ConsoleMapLandmarkOut,
    MapLandmarkCreateIn,
    MapLandmarkUpdateIn,
)
from apps.geo.landmarks import LABEL_POSITIONS, LANDMARK_PRESETS
from apps.geo.models import CityLandmark, Region
from apps.media.models import Media

router = Router(tags=["管理控制台·地图组件"], auth=AdminAuth())


def _client_ip(request) -> str | None:
    return request.META.get("REMOTE_ADDR")


def _resolve_city(adcode: int) -> Region:
    region = Region.objects.filter(adcode=adcode, level=RegionLevel.CITY).first()
    if region is None:
        raise ApiError(422, f"城市不存在：{adcode}", "landmark_city_invalid")
    return region


def _resolve_image(image_id: int | None) -> Media | None:
    if image_id is None:
        return None
    media = Media.objects.filter(id=image_id).first()
    if media is None:
        raise ApiError(422, f"图片媒体不存在：{image_id}", "media_not_found")
    return media


def _validate_name(name: str | None) -> str:
    clean = (name or "").strip()
    if not clean:
        raise validation("地标名称不能为空", "landmark_name_required")
    if len(clean) > 32:
        raise validation("地标名称最多 32 个字", "landmark_name_too_long")
    return clean


def _validate_preset(preset_key: str | None) -> str:
    clean = (preset_key or "").strip()
    if clean and clean not in LANDMARK_PRESETS:
        raise validation(f"内置图标不存在：{clean}", "landmark_preset_invalid")
    return clean


def _validate_label_pos(value: str | None, label: str) -> str:
    clean = (value or "").strip()
    if clean and clean not in LABEL_POSITIONS:
        raise validation(f"{label}仅支持 {'/'.join(LABEL_POSITIONS)} 或留空", "landmark_label_pos_invalid")
    return clean


def _validate_visibility(show_desktop: bool, show_mobile: bool) -> None:
    if not show_desktop and not show_mobile:
        raise validation("桌面端与移动端至少保留一端显示", "landmark_visibility_invalid")


def _validate_image_source(preset_key: str, image_id: int | None) -> None:
    if not preset_key and image_id is None:
        raise validation("请选择内置图标或上传自定义图标", "landmark_image_required")


def _check_slot_conflict(
    region_id: int,
    show_desktop: bool,
    show_mobile: bool,
    is_active: bool,
    exclude_id: int | None = None,
) -> None:
    """同一城市同一端，启用态只能有一个图标；停用记录不占位。"""
    if not is_active:
        return
    siblings = CityLandmark.objects.filter(region_id=region_id, is_active=True)
    if exclude_id is not None:
        siblings = siblings.exclude(id=exclude_id)
    if show_desktop and siblings.filter(show_on_desktop=True).exists():
        raise validation(
            "该城市桌面端已有启用中的地标图标，请先停用或关闭原图标的桌面端显示",
            "landmark_slot_conflict",
        )
    if show_mobile and siblings.filter(show_on_mobile=True).exists():
        raise validation(
            "该城市移动端已有启用中的地标图标，请先停用或关闭原图标的移动端显示",
            "landmark_slot_conflict",
        )


@router.get(
    "/console/map-landmarks",
    response=list[ConsoleMapLandmarkOut],
    summary="城市地标图标列表（含停用，可按城市筛选）",
)
def console_list_map_landmarks(request, cityAdcode: int | None = None):
    qs = CityLandmark.objects.select_related("region", "image").filter(region__level=RegionLevel.CITY)
    if cityAdcode:
        qs = qs.filter(region_id=cityAdcode)
    return [
        ConsoleMapLandmarkOut.from_landmark(row)
        for row in qs.order_by("region_id", "sort_order", "id")
    ]


@router.post("/console/map-landmarks", response=ConsoleMapLandmarkOut, summary="新增城市地标图标")
def console_create_map_landmark(request, payload: MapLandmarkCreateIn):
    region = _resolve_city(payload.adcode)
    name = _validate_name(payload.name)
    preset_key = _validate_preset(payload.presetKey)
    image = _resolve_image(payload.imageId)
    _validate_image_source(preset_key, image.id if image else None)
    label_desk = _validate_label_pos(payload.labelPosDesk, "桌面端标签位置")
    label_mobile = _validate_label_pos(payload.labelPosMobile, "移动端标签位置")
    _validate_visibility(payload.showOnDesktop, payload.showOnMobile)
    _check_slot_conflict(region.adcode, payload.showOnDesktop, payload.showOnMobile, payload.isActive)

    landmark = CityLandmark.objects.create(
        region=region,
        name=name,
        preset_key=preset_key,
        image=image,
        show_on_desktop=payload.showOnDesktop,
        show_on_mobile=payload.showOnMobile,
        label_pos_desktop=label_desk,
        label_pos_mobile=label_mobile,
        sort_order=payload.sortOrder,
        is_active=payload.isActive,
    )
    record_audit(
        request.auth,
        "landmark_create",
        "landmark",
        landmark.id,
        {
            "adcode": region.adcode,
            "cityName": region.name,
            "name": name,
            "presetKey": preset_key,
            "imageId": image.id if image else None,
            "showOnDesktop": payload.showOnDesktop,
            "showOnMobile": payload.showOnMobile,
            "isActive": payload.isActive,
        },
        ip=_client_ip(request),
    )
    return ConsoleMapLandmarkOut.from_landmark(landmark)


@router.patch(
    "/console/map-landmarks/{landmark_id}",
    response=ConsoleMapLandmarkOut,
    summary="修改城市地标图标（名称/图标/两端显示/标签位置/排序/启用）",
)
def console_update_map_landmark(request, landmark_id: int, payload: MapLandmarkUpdateIn):
    landmark = CityLandmark.objects.select_related("region", "image").filter(id=landmark_id).first()
    if landmark is None:
        raise not_found("地标图标不存在", "landmark_not_found")
    data = payload.model_dump(exclude_unset=True)
    if not data:
        raise validation("没有需要更新的字段", "empty_update")

    next_name = _validate_name(data["name"]) if "name" in data else landmark.name
    next_preset = _validate_preset(data["presetKey"]) if "presetKey" in data else landmark.preset_key
    next_image = _resolve_image(data["imageId"]) if "imageId" in data else landmark.image
    _validate_image_source(next_preset, next_image.id if next_image else None)

    next_desk = bool(data["showOnDesktop"]) if "showOnDesktop" in data else landmark.show_on_desktop
    next_mobile = bool(data["showOnMobile"]) if "showOnMobile" in data else landmark.show_on_mobile
    _validate_visibility(next_desk, next_mobile)
    next_label_desk = (
        _validate_label_pos(data["labelPosDesk"], "桌面端标签位置")
        if "labelPosDesk" in data
        else landmark.label_pos_desktop
    )
    next_label_mobile = (
        _validate_label_pos(data["labelPosMobile"], "移动端标签位置")
        if "labelPosMobile" in data
        else landmark.label_pos_mobile
    )
    next_sort = (
        int(data["sortOrder"]) if data.get("sortOrder") is not None else landmark.sort_order
    )
    next_active = bool(data["isActive"]) if "isActive" in data else landmark.is_active

    _check_slot_conflict(
        landmark.region_id, next_desk, next_mobile, next_active, exclude_id=landmark.id
    )

    next_image_id = next_image.id if next_image else None
    comparisons = [
        ("name", landmark.name, next_name),
        ("presetKey", landmark.preset_key, next_preset),
        ("imageId", landmark.image_id, next_image_id),
        ("showOnDesktop", landmark.show_on_desktop, next_desk),
        ("showOnMobile", landmark.show_on_mobile, next_mobile),
        ("labelPosDesk", landmark.label_pos_desktop, next_label_desk),
        ("labelPosMobile", landmark.label_pos_mobile, next_label_mobile),
        ("sortOrder", landmark.sort_order, next_sort),
        ("isActive", landmark.is_active, next_active),
    ]
    changes = {
        key: {"from": old, "to": new} for key, old, new in comparisons if old != new
    }
    if changes:
        landmark.name = next_name
        landmark.preset_key = next_preset
        landmark.image = next_image
        landmark.show_on_desktop = next_desk
        landmark.show_on_mobile = next_mobile
        landmark.label_pos_desktop = next_label_desk
        landmark.label_pos_mobile = next_label_mobile
        landmark.sort_order = next_sort
        landmark.is_active = next_active
        landmark.save()
        record_audit(
            request.auth,
            "landmark_update",
            "landmark",
            landmark.id,
            {"changes": changes},
            ip=_client_ip(request),
        )
    return ConsoleMapLandmarkOut.from_landmark(landmark)


@router.delete("/console/map-landmarks/{landmark_id}", summary="删除城市地标图标")
def console_delete_map_landmark(request, landmark_id: int):
    landmark = CityLandmark.objects.select_related("region").filter(id=landmark_id).first()
    if landmark is None:
        raise not_found("地标图标不存在", "landmark_not_found")
    detail = {
        "adcode": landmark.region_id,
        "cityName": landmark.region.name,
        "name": landmark.name,
        "presetKey": landmark.preset_key,
        "imageId": landmark.image_id,
    }
    landmark.delete()
    record_audit(
        request.auth, "landmark_delete", "landmark", landmark_id, detail, ip=_client_ip(request)
    )
    return {"message": "地标图标已删除", "code": "ok"}
