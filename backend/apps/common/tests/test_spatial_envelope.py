"""MBR 信封粗筛的几何安全性：矩形必须恒为半径圆域的超集。

纯函数单测，不触库；锁定 _envelope_wkt 的保守常量，防止后续改动
让信封缩小到圆内、导致 nearby 条目被粗筛漏掉。
"""

import math
import re

from apps.entries.api import _envelope_wkt

# WKT 参考值：WGS-84 椭球上每度的最小弧长（米）。
# 纬度方向全球最小约 110570 m/deg（赤道）；
# 经度方向取赤道 111320 m/deg，再按 cos(lat) 折算。
MIN_METERS_PER_DEG_LAT = 110_570.0
MIN_METERS_PER_DEG_LNG = 111_320.0

_POLYGON_RE = re.compile(r"POLYGON\(\((.+)\)\)")


def _parse_bounds(wkt: str) -> tuple[float, float, float, float]:
    coords = _POLYGON_RE.search(wkt).group(1).split(",")
    lngs = [float(c.split()[0]) for c in coords]
    lats = [float(c.split()[1]) for c in coords]
    return min(lngs), max(lngs), min(lats), max(lats)


def test_envelope_contains_full_radius_circle():
    lng0, _lat0 = 117.0, 36.65
    for lat in (0.0, 30.0, 60.0, 85.0):
        for radius in (1_000, 50_000, 200_000):
            lng_w, lng_e, lat_s, lat_n = _parse_bounds(_envelope_wkt(lng0, lat, radius))
            half_lat = (lat_n - lat_s) / 2
            half_lng = (lng_e - lng_w) / 2

            # 真实圆域在四个方向需要的最大度数（取全球最小弧长 => 最大度数）
            need_lat = radius / MIN_METERS_PER_DEG_LAT
            need_lng = radius / (MIN_METERS_PER_DEG_LNG * max(math.cos(math.radians(lat)), 1e-6))

            assert half_lat > need_lat, f"lat={lat} r={radius} 纬度半宽不足"
            assert half_lng > need_lng, f"lat={lat} r={radius} 经度半宽不足"
            # 矩形中心不得偏离查询点
            assert abs((lat_n + lat_s) / 2 - lat) < 1e-9
            assert abs((lng_e + lng_w) / 2 - lng0) < 1e-9


def test_envelope_clamps_within_valid_lnglat():
    # 极端半径与高纬不允许产出越界坐标（MySQL 地理 SRS 只接受合法经纬度）
    lng_w, lng_e, lat_s, lat_n = _parse_bounds(_envelope_wkt(179.0, 88.0, 500_000))
    assert -180 <= lng_w < lng_e <= 180
    assert -89.9 <= lat_s < lat_n <= 89.9
