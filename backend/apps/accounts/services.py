"""账号域领域服务：站内通知、审计日志等跨 app 复用的小能力。"""

from __future__ import annotations

from apps.accounts.models import AuditLog, Notification


def notify(user, category: str, title: str, content: str = "", link: str = "") -> Notification | None:
    """给指定用户发站内通知；用户为空（历史快照数据）时安静跳过。"""
    if user is None:
        return None
    return Notification.objects.create(
        user=user, category=category, title=title, content=content, link=link
    )


def record_audit(
    actor,
    action: str,
    target_type: str,
    target_id,
    detail: dict | None = None,
    ip: str | None = None,
) -> AuditLog:
    """关键操作统一审计入口（审核、权限变更、删除等）。

    target_id 收敛为字符串落库（AuditLog.target_id 是 CharField），None 落空串；
    actor 允许 None（系统动作/操作人已硬删），ip 由视图从 REMOTE_ADDR 透传。
    """
    return AuditLog.objects.create(
        actor=actor,
        action=action,
        target_type=target_type,
        target_id="" if target_id is None else str(target_id),
        detail=detail or {},
        ip=ip,
    )
