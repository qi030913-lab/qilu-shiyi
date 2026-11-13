"""账号域领域服务：站内通知等跨 app 复用的小能力。"""

from __future__ import annotations

from apps.accounts.models import Notification


def notify(user, category: str, title: str, content: str = "", link: str = "") -> Notification | None:
    """给指定用户发站内通知；用户为空（历史快照数据）时安静跳过。"""
    if user is None:
        return None
    return Notification.objects.create(
        user=user, category=category, title=title, content=content, link=link
    )
