"""从本地 geo/ GeoJSON 幂等生成省/市/区县三级 Region。

数据源为仓库内 DataV 边界文件（无网络依赖）：
- 370000.json         山东省本级
- 370000_full.json    16 地市要素
- {city}_full.json    地市下辖区县要素

重复执行只 update_or_create，不产生重复数据；同时登记已知功能区别名。
"""

from __future__ import annotations

import json
from pathlib import Path

from django.conf import settings
from django.core.management import call_command
from django.core.management.base import BaseCommand

from apps.geo.models import Region, RegionAlias

PROVINCE_ADCODE = 370000

# 素材文档中出现、DataV 词表没有的功能区/新区名 → 吸附标准行政区
KNOWN_ALIASES: dict[int, list[tuple[str, str]]] = {
    370600: [("黄渤海新区", "国家级新区，跨福山/蓬莱，吸附烟台市")],
    370200: [("西海岸新区", "即胶南片区，青岛市西海岸新区")],
}


def load_json(path: Path) -> dict:
    with path.open(encoding="utf-8") as fh:
        return json.load(fh)


def short_name(name: str) -> str:
    if name.endswith(("省", "市")):
        return name[:-1]
    return name


class Command(BaseCommand):
    help = "从 geo/ 本地 GeoJSON 种子化行政区划三级词表（幂等可重跑）"

    def handle(self, *_args, **_options) -> None:
        geo_dir = Path(settings.GEO_DATA_DIR)
        if not geo_dir.exists():
            raise FileNotFoundError(f"GeoJSON 目录不存在：{geo_dir}")

        province_geo = load_json(geo_dir / "370000.json")["features"][0]["properties"]
        province, created = self._upsert_region(province_geo, parent=None)
        self._log(province, created)

        province_full = load_json(geo_dir / "370000_full.json")
        city_count = district_count = 0
        for city_feature in province_full["features"]:
            city_props = city_feature["properties"]
            city, created = self._upsert_region(city_props, parent=province)
            self._log(city, created)
            city_count += 1

            city_file = geo_dir / f"{city.adcode}_full.json"
            if not city_file.exists():
                self.stdout.write(self.style.WARNING(f"  缺少边界文件 {city_file.name}，跳过区县"))
                continue
            city_geo = load_json(city_file)
            for district_feature in city_geo["features"]:
                props = district_feature["properties"]
                if props["adcode"] == city.adcode:  # 地市自身要素跳过
                    continue
                district, created = self._upsert_region(props, parent=city)
                self._log(district, created)
                district_count += 1

        alias_count = self._seed_aliases()

        # 城市地标默认图标（仅对尚无配置的城市写入，幂等且不覆盖后台自定义）
        call_command("seed_landmarks", verbosity=0)

        self.stdout.write(
            self.style.SUCCESS(
                f"行政区划种子完成：1 省 + {city_count} 市 + {district_count} 区县，别名 {alias_count} 条"
            )
        )

    def _upsert_region(self, props: dict, parent: Region | None) -> tuple[Region, bool]:
        center = props.get("center") or [None, None]
        centroid = props.get("centroid")
        region, created = Region.objects.update_or_create(
            adcode=props["adcode"],
            defaults={
                "name": props["name"],
                "short_name": short_name(props["name"]),
                "level": props["level"],
                "parent": parent,
                "center_lng": center[0],
                "center_lat": center[1],
                "centroid_lng": centroid[0] if centroid else None,
                "centroid_lat": centroid[1] if centroid else None,
                "children_num": props.get("childrenNum", 0),
            },
        )
        return region, created

    def _seed_aliases(self) -> int:
        count = 0
        for adcode, rows in KNOWN_ALIASES.items():
            region = Region.objects.filter(adcode=adcode).first()
            if region is None:
                continue
            for alias, note in rows:
                _, created = RegionAlias.objects.update_or_create(
                    alias=alias, defaults={"region": region, "note": note}
                )
                count += int(created)
        return count

    def _log(self, region: Region, created: bool) -> None:
        verb = "新增" if created else "更新"
        self.stdout.write(f"  [{verb}] {region.adcode} {region.name}（{region.get_level_display()}）")
