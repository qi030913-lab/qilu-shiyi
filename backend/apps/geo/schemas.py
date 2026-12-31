"""行政区 schema，与前端 Region / RegionStat 同构。"""

from __future__ import annotations

from ninja import Schema


class RegionOut(Schema):
    adcode: int
    name: str
    level: str
    parentAdcode: int | None = None
    center: list[float]  # [lng, lat] WGS-84
    entryCount: int | None = None


class RegionStat(Schema):
    adcode: int
    name: str
    center: list[float]
    entryCount: int


class RegionTownOut(Schema):
    """乡镇/村地名选项（一期由条目原始地名聚合派生，二期乡镇词表导入后切换数据源）。"""

    name: str
    entryCount: int
