"""媒体素材：内容哈希去重，条目/作品多对多挂载。

对象名 entries/{hash[:2]}/{hash}.{ext}，同一文件只存一份；
宽 <400 标 is_low_quality 且禁作 hero（导入器与 API 共同遵守）。
"""

from django.db import models

from apps.common.choices import MediaType
from apps.common.models import TimeStampedModel


def media_upload_path(instance: "Media", filename: str) -> str:
    """以内容哈希命名，天然去重；filename 仅用来兜底扩展名。"""
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else "bin"
    return f"entries/{instance.sha256[:2]}/{instance.sha256}.{ext}"


class Media(TimeStampedModel):
    file = models.FileField("文件", upload_to=media_upload_path, max_length=255)
    sha256 = models.CharField("SHA-256", max_length=64, unique=True)
    media_type = models.CharField(
        "媒体类型", max_length=16, choices=MediaType.choices, default=MediaType.IMAGE
    )
    original_name = models.CharField("原始文件名", max_length=255, blank=True)
    mime = models.CharField("MIME", max_length=64, blank=True)
    size_bytes = models.PositiveBigIntegerField("字节数", default=0)
    width = models.PositiveIntegerField("宽", null=True, blank=True)
    height = models.PositiveIntegerField("高", null=True, blank=True)
    is_low_quality = models.BooleanField("低清（宽<400）", default=False)
    had_no_extension = models.BooleanField("原文件无扩展名", default=False)
    uploader = models.ForeignKey(
        "accounts.User",
        verbose_name="上传者",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="uploaded_media",
    )

    class Meta:
        db_table = "media"
        verbose_name = "媒体素材"
        verbose_name_plural = verbose_name
        indexes = [
            models.Index(fields=["media_type", "is_low_quality"], name="idx_media_type_lq"),
        ]

    def __str__(self) -> str:  # pragma: no cover
        return f"{self.sha256[:12]}…({self.media_type})"


class EntryMedia(TimeStampedModel):
    entry = models.ForeignKey("entries.Entry", on_delete=models.CASCADE, related_name="media_list")
    media = models.ForeignKey(Media, on_delete=models.CASCADE, related_name="entry_links")
    caption = models.CharField("图注", max_length=255, blank=True)
    sort_order = models.PositiveIntegerField("排序", default=0)
    is_cover = models.BooleanField("作为封面", default=False)

    class Meta:
        db_table = "entry_media"
        verbose_name = "条目媒体"
        verbose_name_plural = verbose_name
        unique_together = [("entry", "media")]
        ordering = ["-is_cover", "sort_order", "id"]


class WorkMedia(TimeStampedModel):
    work = models.ForeignKey("works.Work", on_delete=models.CASCADE, related_name="media_list")
    media = models.ForeignKey(Media, on_delete=models.CASCADE, related_name="work_links")
    caption = models.CharField("图注", max_length=255, blank=True)
    sort_order = models.PositiveIntegerField("排序", default=0)
    is_cover = models.BooleanField("作为封面", default=False)

    class Meta:
        db_table = "work_media"
        verbose_name = "作品媒体"
        verbose_name_plural = verbose_name
        unique_together = [("work", "media")]
        ordering = ["-is_cover", "sort_order", "id"]
