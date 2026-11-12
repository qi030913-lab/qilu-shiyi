"""分类词表 schema，与前端 Category 同构。"""

from __future__ import annotations

from ninja import Schema


class CategoryOut(Schema):
    key: str
    label: str
    count: int


class TagOut(Schema):
    id: int
    name: str
