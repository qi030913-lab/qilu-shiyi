"""看板统计 schema，与 frontend/src/types 看板类型同构。"""

from __future__ import annotations

from ninja import Schema


class PlatformStat(Schema):
    key: str
    label: str
    value: str
    sub: str = ""


class NewsItem(Schema):
    id: int
    title: str
    date: str
    dot: str


class GrowthCurve(Schema):
    months: list[str]
    students: list[int]
    works: list[int]
    views: list[int]


class ChartSlice(Schema):
    name: str
    value: int


class RelationNode(Schema):
    name: str
    value: str


class RelationNetwork(Schema):
    center: dict
    nodes: list[RelationNode]
