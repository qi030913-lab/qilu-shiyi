"""站点运营服务层：公开可见集过滤、60s 进程缓存、AI 内容 DB 优先读取。

缓存刻意只做进程内单例字典，不引入 Redis：一期无强一致需求，
多 worker 部署下各进程缓存独立，写操作只失效本进程缓存，
发布后的最长跨 worker 滞后窗口为 60s（runbook 已写明此口径）。
预览态（?preview=1）不读不写缓存，避免管理员视图污染公开缓存。
"""

from __future__ import annotations

import time

from django.db import DatabaseError
from django.db.models import Q
from django.utils import timezone

from apps.common.api_errors import validation
from apps.common.choices import AiContentKey, AnnouncementStatus, BannerPosition
from apps.siteops.models import AiContentSetting, Announcement, Banner

PUBLIC_CACHE_TTL_SECONDS = 60.0

# cache_key -> (过期 monotonic 时间戳, 模型实例列表)
_cache: dict[str, tuple[float, list]] = {}


def invalidate_public_cache() -> None:
    """所有控制台写操作后调用：公告/Banner 公开缓存整体失效。"""
    _cache.clear()


def _cache_get(key: str) -> list | None:
    hit = _cache.get(key)
    if hit is not None and hit[0] > time.monotonic():
        return hit[1]
    return None


def _cache_set(key: str, rows: list) -> None:
    _cache[key] = (time.monotonic() + PUBLIC_CACHE_TTL_SECONDS, rows)


# ---------- 公告 ----------
def _public_announcement_qs(preview: bool):
    qs = Announcement.objects.select_related("author")
    if not preview:
        now = timezone.now()
        qs = qs.filter(status=AnnouncementStatus.PUBLISHED).filter(
            Q(publish_at__isnull=True) | Q(publish_at__lte=now)
        ).filter(
            Q(expire_at__isnull=True) | Q(expire_at__gte=now)
        )
    return qs.order_by("-is_pinned", "-created_at", "-id")


def get_public_announcements(preview: bool = False) -> list[Announcement]:
    """公开可见公告；preview=True 时并入草稿/未生效/已过期行（管理员预览）。"""
    if preview:
        return list(_public_announcement_qs(True))
    cached = _cache_get("announcements")
    if cached is not None:
        return cached
    rows = list(_public_announcement_qs(False))
    _cache_set("announcements", rows)
    return rows


# ---------- Banner ----------
def _public_banner_qs(preview: bool):
    qs = Banner.objects.select_related("image")
    if not preview:
        qs = qs.filter(is_active=True, position=BannerPosition.HOME_HERO)
    return qs.order_by("sort_order", "id")


def get_public_banners(preview: bool = False) -> list[Banner]:
    if preview:
        return list(_public_banner_qs(True))
    cached = _cache_get("banners")
    if cached is not None:
        return cached
    rows = list(_public_banner_qs(False))
    _cache_set("banners", rows)
    return rows


# ---------- AI 运营内容 ----------
def _ai_fallback(key: str) -> list:
    # 惰性 import 规避 apps.ai.api ↔ 本模块的循环导入；常量是纯字面量，调用时模块必然已加载
    from apps.ai.api import CAPABILITIES, SUGGESTED_QUESTIONS

    return {
        AiContentKey.SUGGESTED_QUESTIONS: SUGGESTED_QUESTIONS,
        AiContentKey.CAPABILITIES: CAPABILITIES,
    }[key]


def get_ai_payload(key: str) -> list:
    """DB 优先；无行或查询失败（如表尚未迁移）时回落 apps.ai.api 模块常量。"""
    try:
        setting = AiContentSetting.objects.filter(key=key).first()
    except DatabaseError:
        # 表尚未迁移等数据库层异常：模块常量兜底，公开端点永不为空
        return _ai_fallback(key)
    if setting is None:
        return _ai_fallback(key)
    return setting.payload


def validate_ai_payload(key: str, payload: list) -> None:
    """结构校验：与 apps.ai.api 两个常量逐字段同构，非法一律 422 ai_payload_invalid。"""
    if not isinstance(payload, list) or not payload:
        raise validation("AI 内容载荷必须是非空数组", "ai_payload_invalid")
    if key == AiContentKey.SUGGESTED_QUESTIONS:
        for item in payload:
            questions = item.get("questions") if isinstance(item, dict) else None
            if (
                not isinstance(item, dict)
                or not isinstance(item.get("group"), str)
                or not item["group"].strip()
                or not isinstance(questions, list)
                or not questions
                or not all(isinstance(q, str) and q.strip() for q in questions)
            ):
                raise validation(
                    "推荐提问须为 {group: string, questions: string[]} 结构且不能为空",
                    "ai_payload_invalid",
                )
    elif key == AiContentKey.CAPABILITIES:
        required = ("key", "title", "desc", "icon")
        for item in payload:
            if not isinstance(item, dict) or not all(
                isinstance(item.get(field), str) and item[field].strip() for field in required
            ):
                raise validation(
                    "能力卡须为 {key, title, desc, icon} 全字符串结构且不能为空",
                    "ai_payload_invalid",
                )
