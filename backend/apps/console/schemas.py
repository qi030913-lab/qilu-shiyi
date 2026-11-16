"""管理控制台 Ninja schema，camelCase 与前端契约同构。"""

from __future__ import annotations

from ninja import Schema


class ConsoleSummaryOut(Schema):
    users: int
    students: int
    teachers: int
    admins: int
    entries: int
    works: int
    pendingReviews: int
    pendingClaims: int
    pendingComments: int
    auditLogs7d: int
