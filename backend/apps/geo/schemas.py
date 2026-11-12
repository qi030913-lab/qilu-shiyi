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
