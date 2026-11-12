"""Ninja 通用 schema 与序列化辅助。

字段命名直接采用前端 TypeScript 契约的 camelCase，Ninja 按字段名原样出参，
避免在接口层维护 alias 映射。
"""

from __future__ import annotations

from typing import Generic, TypeVar

from ninja import Field, Schema

T = TypeVar("T")


# Pydantic 泛型模型沿用 Generic[T] 写法（PEP 695 方括号泛型在 Ninja 出参上未验证），忽略 UP046
class PageResult(Schema, Generic[T]):  # noqa: UP046
    """与前端 PageResult<T> 同构。"""

    items: list[T]
    total: int
    page: int
    pageSize: int


class MessageOut(Schema):
    message: str
    code: str = "ok"


def paginate(queryset, page: int, page_size: int, serializer) -> dict:
    """手工分页装配；serializer 负责 ORM 对象 → Schema 的字段映射。"""
    page = max(page, 1)
    page_size = min(max(page_size, 1), 100)
    total = queryset.count()
    start = (page - 1) * page_size
    items = [serializer(obj) for obj in queryset[start : start + page_size]]
    return {"items": items, "total": total, "page": page, "pageSize": page_size}


def media_url(file_field) -> str | None:
    """FileField → 可访问 URL；无文件返回 None（前端回落分类占位封面）。"""
    if not file_field:
        return None
    url = file_field.url
    return url if url.startswith(("http://", "https://", "/")) else f"/{url}"


def iso(dt) -> str | None:
    """datetime → ISO 字符串；None 透传。"""
    return dt.isoformat() if dt else None


# 仅用于 OpenAPI 文档展示通用查询参数
class PaginationQuery(Schema):
    page: int = Field(1, ge=1, description="页码，从 1 开始")
    pageSize: int = Field(9, ge=1, le=100, description="每页条数，上限 100")
