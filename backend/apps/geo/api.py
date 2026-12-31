"""行政区接口：地区树、密度聚合、下钻统计。

条目可能挂在区县/市级 region 上，市级密度按 adcode 前四位前缀向上归集；
所有计数只统计前台可见条目（published/featured，未软删）。
"""

from __future__ import annotations

from django.db.models import Count
from ninja import Router

from apps.common.api_errors import not_found
from apps.common.choices import EntryStatus, RegionLevel
from apps.entries.models import Entry
from apps.geo.models import Region
from apps.geo.schemas import RegionOut, RegionStat, RegionTownOut

router = Router(tags=["行政区"])

PROVINCE_ADCODE = 370000
VISIBLE_STATUSES = (EntryStatus.PUBLISHED, EntryStatus.FEATURED)


def _center(region: Region) -> list[float]:
    lng = region.centroid_lng if region.centroid_lng is not None else region.center_lng
    lat = region.centroid_lat if region.centroid_lat is not None else region.center_lat
    return [float(lng), float(lat)]


def _region_out(region: Region, entry_count: int | None = None) -> dict:
    return {
        "adcode": region.adcode,
        "name": region.name,
        "level": region.level,
        "parentAdcode": region.parent_id,
        "center": _center(region),
        "entryCount": entry_count,
    }


def _entry_counts_by_region() -> dict[int, int]:
    """region_id → 可见条目数（条目直接挂载粒度）。"""
    rows = (
        Entry.objects.filter(status__in=VISIBLE_STATUSES, deleted_at__isnull=True)
        .values("region_id")
        .annotate(n=Count("id"))
    )
    return {row["region_id"]: row["n"] for row in rows}


def _city_rollup(direct: dict[int, int]) -> dict[int, int]:
    """区级计数按前四位归集到市。"""
    rolled: dict[int, int] = {}
    for adcode, count in direct.items():
        city_adcode = int(str(adcode)[:4] + "00")
        rolled[city_adcode] = rolled.get(city_adcode, 0) + count
    return rolled


@router.get("/regions", response=list[RegionOut], summary="下级行政区（默认省+16 市）")
def list_regions(request, parentAdcode: int = PROVINCE_ADCODE):
    if parentAdcode == PROVINCE_ADCODE:
        regions = list(Region.objects.filter(level=RegionLevel.PROVINCE)) + list(
            Region.objects.filter(level=RegionLevel.CITY).order_by("adcode")
        )
        counts = _city_rollup(_entry_counts_by_region())
        return [_region_out(r, counts.get(r.adcode)) for r in regions]
    parent = Region.objects.filter(adcode=parentAdcode).first()
    if parent is None:
        raise not_found("行政区不存在", "region_not_found")
    return [_region_out(r) for r in parent.children.order_by("adcode")]


@router.get("/regions/stats", response=list[RegionStat], summary="16 市条目密度聚合")
def region_stats(request):
    counts = _city_rollup(_entry_counts_by_region())
    cities = Region.objects.filter(level=RegionLevel.CITY).order_by("adcode")
    return [
        {
            "adcode": city.adcode,
            "name": city.name,
            "center": _center(city),
            "entryCount": counts.get(city.adcode, 0),
        }
        for city in cities
    ]


@router.get("/regions/{adcode}/children", response=list[RegionOut], summary="区县下钻")
def region_children(request, adcode: int):
    region = Region.objects.filter(adcode=adcode).first()
    if region is None:
        raise not_found("行政区不存在", "region_not_found")
    return [_region_out(child) for child in region.children.order_by("adcode")]


@router.get("/regions/{adcode}/stats", response=list[RegionStat], summary="市内各区县条目密度")
def region_detail_stats(request, adcode: int):
    region = Region.objects.filter(adcode=adcode).first()
    if region is None:
        raise not_found("行政区不存在", "region_not_found")
    direct = _entry_counts_by_region()
    prefix = str(adcode)[:4]
    buckets: dict[int, int] = {}
    for child_adcode, count in direct.items():
        if str(child_adcode).startswith(prefix) and child_adcode != adcode:
            buckets[child_adcode] = buckets.get(child_adcode, 0) + count
    districts = Region.objects.filter(adcode__in=buckets.keys()).order_by("adcode")
    return [
        {
            "adcode": d.adcode,
            "name": d.short_name or d.name,
            "center": _center(d),
            "entryCount": buckets[d.adcode],
        }
        for d in districts
    ]


@router.get(
    "/regions/{adcode}/towns",
    response=list[RegionTownOut],
    summary="区内乡镇/村地名选项（源自条目原始地名，供检索下拉）",
)
def region_towns(request, adcode: int):
    """提取区县内条目原始地名中「区县名之后」的细粒度部分作下拉选项。

    一期词表缺口：行政区表只到区县级，乡镇/村下拉的选项由已有条目聚合派生，
    条目录入时地名写到街道/村粒度后选项自动丰富；二期导入乡镇/村词表后，
    仅需替换本端点数据源（region 表新增 town 层级），前端契约不变。
    """
    region = Region.objects.filter(adcode=adcode).first()
    if region is None:
        raise not_found("行政区不存在", "region_not_found")
    anchor = region.short_name or region.name
    counter: dict[str, int] = {}
    rows = (
        Entry.objects.filter(status__in=VISIBLE_STATUSES, deleted_at__isnull=True)
        .filter(region_id=adcode)
        .values_list("region_name", flat=True)
    )
    for raw in rows:
        name = (raw or "").strip()
        if not name:
            continue
        idx = name.find(anchor)
        if idx < 0:
            continue
        tail = name[idx + len(anchor):].strip(" ·-/、，")
        if tail:
            counter[tail] = counter.get(tail, 0) + 1
    return [
        {"name": name, "entryCount": count}
        for name, count in sorted(counter.items(), key=lambda kv: (-kv[1], kv[0]))
    ]
