"""素材地点文本 → Region 链式匹配。

策略（全部可解释，不靠模糊相似度）：
1. 剥除括注与书名号，保留原文在 Entry.region_name；
2. RegionAlias 优先（黄渤海新区/西海岸新区等功能区）；
3. 市内按区县名包含匹配，命中多个区县退回市级；
4. 出现镇/街道/村字样 → 吸附区县质心并标 geo_precision=town，不进 nearby 推荐；
5. 出省或全省/无点位 → 省级兜底，issue 进零静默丢失报告。
"""

from __future__ import annotations

import re
from dataclasses import dataclass

from apps.common.choices import GeoPrecision
from apps.geo.models import Region, RegionAlias

PROVINCE_ADCODE = 370000
PAREN_RE = re.compile(r"[（(]([^（）()]+)[）)]")
TOWN_RE = re.compile(r"[一-龥]{1,12}(?:镇|街道|村|社区)")
OUT_OF_SHANDONG_RE = re.compile(r"^(江苏省|河北省|河南省|安徽省|浙江省|广东省|北京市|天津市)")


@dataclass
class RegionMatch:
    region: Region
    precision: str
    issue: str | None = None
    note: str = ""


class RegionMatcher:
    """加载一次词表，导入全程复用（153 行，无需反复查库）。"""

    def __init__(self) -> None:
        self.province = Region.objects.get(adcode=PROVINCE_ADCODE)
        self.cities = list(Region.objects.filter(level="city").prefetch_related("children"))
        self.aliases = list(RegionAlias.objects.select_related("region"))
        self._city_by_name = {c.short_name: c for c in self.cities}

    def match(self, raw_text: str) -> RegionMatch:
        text = (raw_text or "").strip()
        plain = PAREN_RE.sub("", text).replace("　", " ")

        # 括注里也可能出现「全省」「无具体点位」，先于剥除结果判断
        if "无具体点位" in text or "全省" in text:
            return RegionMatch(self.province, GeoPrecision.CITY, note="无具体点位，省级兜底")

        if OUT_OF_SHANDONG_RE.search(plain):
            return RegionMatch(
                self.province,
                GeoPrecision.CITY,
                issue="region_out_of_scope",
                note=f"出省地点，省级兜底：{text}",
            )
        # 1. 功能区别名优先
        for alias in self.aliases:
            if alias.alias in text:
                return RegionMatch(
                    alias.region,
                    GeoPrecision.DISTRICT,
                    note=f"功能区别名「{alias.alias}」吸附 {alias.region.name}",
                )

        # 2. 定位地市
        city = self._find_city(plain)
        if city is None:
            return RegionMatch(
                self.province,
                GeoPrecision.CITY,
                issue="region_unmatched",
                note=f"未识别地市，省级兜底：{text}",
            )

        # 3. 区县匹配（多个命中则退回市级）
        districts = self._find_districts(city, plain)
        has_town = bool(TOWN_RE.search(plain))

        if len(districts) == 1:
            district = districts[0]
            if has_town:
                return RegionMatch(
                    district, GeoPrecision.TOWN, note="乡镇村级地点，吸附区县质心，不进 nearby"
                )
            return RegionMatch(district, GeoPrecision.DISTRICT)
        if len(districts) > 1:
            return RegionMatch(city, GeoPrecision.CITY, note=f"跨区县{('、'.join(d.name for d in districts))}，退市级")
        if has_town:
            return RegionMatch(city, GeoPrecision.TOWN, note="乡镇村但缺区县，吸附市域质心")
        return RegionMatch(city, GeoPrecision.CITY)

    def _find_city(self, text: str) -> Region | None:
        for short, city in self._city_by_name.items():
            if short in text or city.name in text:
                return city
        return None

    def _find_districts(self, city: Region, text: str) -> list[Region]:
        hits: list[Region] = []
        for district in city.children.all():
            if district.short_name in text or district.name in text:
                hits.append(district)
        return hits

    @staticmethod
    def coordinates(match: RegionMatch) -> tuple[float, float]:
        """优先质心（面状代表点），缺失时回退中心坐标。"""
        region = match.region
        lng = region.centroid_lng or region.center_lng
        lat = region.centroid_lat or region.center_lat
        return float(lng), float(lat)
