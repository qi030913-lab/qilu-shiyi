"""站点运营模型（C4 内容型 + C5 装修型）。

C4 两张表是有独立生命周期的内容实体（草稿/发布/置顶/定时、分页与逐条审计），
不进装修 JSON 树。首页七大分类入口的运营数据复用 taxonomy.Category（含封面图）。
C5 SiteLayout 是单例双 JSON 树（draft/published），承载全部展示型配置：
文案、导航、首页分区、卡片数量、Tab、chips、网格列数。一期不做 Celery
定时上下线，publish_at/expire_at 仅作过滤与二期 beat 预留。
"""

from django.db import models

from apps.common.choices import AiContentKey, AnnouncementStatus, HomeBackgroundPreset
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


class SiteLayout(models.Model):
    """站点装修树单例（id 恒为 1）：草稿/已发布双 JSON 树 + 版本号乐观锁。

    控制台编辑只写 draft；publish 在单事务内把 draft 复制到 published、
    version+1 并失效公开 60s 进程缓存。树契约与白名单见 services.default_tree /
    validate_tree，本表不感知树内结构。
    """

    draft = models.JSONField("草稿树", default=dict)
    published = models.JSONField("已发布树", default=dict)
    version = models.PositiveIntegerField("发布版本号", default=0)
    draft_updated_by = models.ForeignKey(
        "accounts.User", verbose_name="草稿最后修改人", on_delete=models.SET_NULL,
        null=True, blank=True, related_name="site_layout_drafts",
    )
    draft_updated_at = models.DateTimeField("草稿最后修改时间", null=True, blank=True)
    published_by = models.ForeignKey(
        "accounts.User", verbose_name="发布人", on_delete=models.SET_NULL,
        null=True, blank=True, related_name="site_layout_publishes",
    )
    published_at = models.DateTimeField("发布时间", null=True, blank=True)

    class Meta:
        db_table = "site_layouts"
        verbose_name = "站点装修树"
        verbose_name_plural = verbose_name

    def __str__(self) -> str:  # pragma: no cover
        return f"SiteLayout#v{self.version}"


class HomeBackground(TimeStampedModel):
    """首页背景运营单例（id 恒为 1）：内置预设或管理员上传的自定义底图。

    与 SiteLayout 双树分离：背景切换即时生效，不带草稿/发布两态，
    写操作落审计日志；内置预设时 image 恒为空，自定义时 image 必填。
    """

    preset_key = models.CharField(
        "背景预设", max_length=32, choices=HomeBackgroundPreset.choices,
        default=HomeBackgroundPreset.BLUE_SEA,
    )
    image = models.ForeignKey(
        "media.Media", verbose_name="自定义背景图", on_delete=models.SET_NULL,
        null=True, blank=True, related_name="home_backgrounds",
    )
    updated_by = models.ForeignKey(
        "accounts.User", verbose_name="最后修改人", on_delete=models.SET_NULL,
        null=True, blank=True, related_name="home_background_updates",
    )

    class Meta:
        db_table = "home_backgrounds"
        verbose_name = "首页背景"
        verbose_name_plural = verbose_name

    def __str__(self) -> str:  # pragma: no cover
        return f"HomeBackground#{self.pk}:{self.preset_key}"
