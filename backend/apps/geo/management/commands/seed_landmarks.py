"""初始化城市代表图标（地图点景插画）默认配置。

口径：
- 默认 12 条映射自原前端 HOME_LANDMARKS（9 个城市已配置，其余城市由后台自定义补充）；
- 仅当城市「尚无任何地标记录」时写入该城市默认行，重跑幂等且不覆盖后台自定义；
- 由 seed_regions 末尾自动调用，也可单独执行 `python manage.py seed_landmarks`。
"""

from __future__ import annotations

from django.core.management.base import BaseCommand
from django.db import transaction

from apps.common.choices import RegionLevel
from apps.geo.models import CityLandmark, Region

# (城市 adcode, 地标名称, 内置图键, 桌面端显示, 移动端显示, 桌面端标签位置, 移动端标签位置, 排序)
DEFAULT_LANDMARKS: list[tuple[int, str, str, bool, bool, str, str, int]] = [
    (370100, "泉城大殿", "hall", True, True, "top", "bottom", 0),
    (370600, "滨海天际线", "skyline", True, False, "", "", 0),
    (370200, "海上红阁", "red-pavilion", True, True, "", "", 0),
    (370900, "泰山古寺", "temple", True, False, "right", "", 0),
    (370800, "先贤石像", "statue", True, True, "", "", 0),
    (371300, "沂蒙院落", "courtyard", True, True, "", "", 0),
    (371100, "胶东石屋", "village", True, True, "", "", 0),
    (371600, "河畔小亭", "pavilion", False, True, "", "top", 0),
    (370300, "龙山黑陶", "pottery", False, True, "", "", 0),
    (370600, "烟台灯塔", "lighthouse", False, True, "", "top", 1),
    (370900, "五岳独尊", "monument", False, True, "", "left", 1),
    (371700, "曹州牡丹", "peony", False, True, "", "", 0),
]


class Command(BaseCommand):
    help = "初始化城市地标默认图标（仅对尚无地标配置的城市写入，重跑幂等，不覆盖后台自定义）"

    @transaction.atomic
    def handle(self, *_args, **_options) -> None:
        cities: dict[int, list[tuple[int, str, str, bool, bool, str, str, int]]] = {}
        for row in DEFAULT_LANDMARKS:
            cities.setdefault(row[0], []).append(row)

        created = skipped = 0
        for adcode, rows in cities.items():
            region = Region.objects.filter(adcode=adcode, level=RegionLevel.CITY).first()
            if region is None:
                continue
            if CityLandmark.objects.filter(region=region).exists():
                skipped += 1
                continue
            for _adcode, name, preset_key, desk, mobile, label_desk, label_mobile, sort_order in rows:
                CityLandmark.objects.create(
                    region=region,
                    name=name,
                    preset_key=preset_key,
                    show_on_desktop=desk,
                    show_on_mobile=mobile,
                    label_pos_desktop=label_desk,
                    label_pos_mobile=label_mobile,
                    sort_order=sort_order,
                )
                created += 1

        self.stdout.write(
            self.style.SUCCESS(
                f"城市地标默认图标初始化完成：新增 {created} 条，跳过已配置城市 {skipped} 个"
            )
        )
