"""站点运营内容型模型（C4）：公告、首页 Banner、AI 运营内容。

与 C5 SiteLayout 的边界：这三张表是有独立生命周期的内容实体
（草稿/发布/置顶/定时、挂 Media 外键、分页与逐条审计），不进装修 JSON 树。
一期不做 Celery 定时上下线，publish_at/expire_at 仅作过滤与二期 beat 预留。
"""

from django.db import models

from apps.common.choices import AiContentKey, AnnouncementStatus, BannerPosition
from apps.common.models import TimeStampedModel


class Announcement(TimeStampedModel):
    """站内公告：草稿/已发布二态，可置顶，可预留生效/过期时间。"""

    title = models.CharField("标题", max_length=200)
    content = models.TextField("正文")
    status = models.CharField(
        "状态", max_length=16, choices=AnnouncementStatus.choices,
        default=AnnouncementStatus.DRAFT, db_index=True,
    )
    is_pinned = models.BooleanField("置顶", default=False, db_index=True)
    publish_at = models.DateTimeField("生效时间", null=True, blank=True)
    expire_at = models.DateTimeField("过期时间", null=True, blank=True)
    author = models.ForeignKey(
        "accounts.User", verbose_name="作者", on_delete=models.SET_NULL,
        null=True, blank=True, related_name="announcements",
    )

    class Meta:
        db_table = "announcements"
        verbose_name = "公告"
        verbose_name_plural = verbose_name
        ordering = ["-is_pinned", "-created_at", "-id"]

    def __str__(self) -> str:  # pragma: no cover
        return self.title


class Banner(TimeStampedModel):
    """首页运营位：图片复用 media.Media（/media/uploads 上传、sha256 去重）。"""

    title = models.CharField("标题", max_length=200, help_text="图片 alt 文案")
    image = models.ForeignKey(
        "media.Media", verbose_name="图片", on_delete=models.SET_NULL,
        null=True, blank=True, related_name="banners",
    )
    link_url = models.CharField("跳转链接", max_length=255, blank=True, default="")
    position = models.CharField(
        "位置", max_length=32, choices=BannerPosition.choices,
        default=BannerPosition.HOME_HERO, db_index=True,
    )
    sort_order = models.PositiveIntegerField("排序", default=0, db_index=True)
    is_active = models.BooleanField("启用", default=True, db_index=True)

    class Meta:
        db_table = "banners"
        verbose_name = "首页 Banner"
        verbose_name_plural = verbose_name
        ordering = ["sort_order", "id"]

    def __str__(self) -> str:  # pragma: no cover
        return self.title


class AiContentSetting(TimeStampedModel):
    """AI 运营内容按 key 单例存储，payload 结构与 apps.ai.api 常量逐字段同构。"""

    key = models.CharField("内容 key", max_length=32, choices=AiContentKey.choices, unique=True)
    payload = models.JSONField("内容载荷", default=list)
    updated_by = models.ForeignKey(
        "accounts.User", verbose_name="最后修改人", on_delete=models.SET_NULL,
        null=True, blank=True, related_name="ai_content_settings",
    )

    class Meta:
        db_table = "ai_content_settings"
        verbose_name = "AI 运营内容"
        verbose_name_plural = verbose_name
        ordering = ["key"]

    def __str__(self) -> str:  # pragma: no cover
        return self.key
