"""分类词表 schema，与前端 Category 同构。"""

from __future__ import annotations

from ninja import Schema


class CategoryOut(Schema):
    key: str
    label: str
    subtitle: str = ""
    coverUrl: str | None = None
    count: int


class TagOut(Schema):
    id: int
    name: str


class TopicOut(Schema):
    """横向专题词表：key 与装修树 topicChips、条目 topicKey 过滤共用同一契约。"""

    key: str
    label: str
    sortOrder: int
