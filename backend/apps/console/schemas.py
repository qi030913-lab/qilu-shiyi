"""管理控制台 Ninja schema，camelCase 与前端契约同构。"""

from __future__ import annotations

from ninja import Schema

from apps.common.api_schemas import iso, media_url
from apps.common.choices import UserRole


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


class ConsoleUserOut(Schema):
    """控制台用户行：比前台 UserOut 多 isActive/isSynthetic/createdAt 管理字段。"""

    id: int
    username: str
    displayName: str
    role: str
    school: str | None = None
    className: str | None = None
    avatar: str | None = None
    isActive: bool
    isSynthetic: bool
    createdAt: str | None = None

    @staticmethod
    def from_user(user) -> ConsoleUserOut:
        return ConsoleUserOut(
            id=user.id,
            username=user.username,
            displayName=user.display_name or user.username,
            role=user.role,
            school=user.school or None,
            className=user.class_name or None,
            avatar=media_url(user.avatar),
            isActive=user.is_active,
            isSynthetic=user.is_synthetic,
            createdAt=iso(user.created_at),
        )


class ConsoleUserCreateIn(Schema):
    """管理员建账号：role 三档全开（本端点是 admin 账号唯一来源，自助注册只给 student/teacher）。"""

    username: str
    password: str
    displayName: str | None = None
    role: str = UserRole.STUDENT
    school: str | None = None
    className: str | None = None


class ConsoleUserUpdateIn(Schema):
    """PATCH 全字段可选；model_dump(exclude_unset=True) 区分「未传」与「显式置空」。"""

    displayName: str | None = None
    role: str | None = None
    school: str | None = None
    className: str | None = None
    isActive: bool | None = None


class AuditLogOut(Schema):
    id: int
    actorId: int | None = None
    actorName: str | None = None
    action: str
    targetType: str
    targetId: str
    detail: dict
    ip: str | None = None
    createdAt: str | None = None

    @staticmethod
    def from_log(log) -> AuditLogOut:
        return AuditLogOut(
            id=log.id,
            actorId=log.actor_id,
            actorName=(log.actor.display_name or log.actor.username) if log.actor else None,
            action=log.action,
            targetType=log.target_type,
            targetId=log.target_id,
            detail=log.detail or {},
            ip=log.ip,
            createdAt=iso(log.created_at),
        )
