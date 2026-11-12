"""教师策展评语：条目详情页的策展卡片。"""

from django.db import models

from apps.common.models import TimeStampedModel


class CurationReview(TimeStampedModel):
    entry = models.ForeignKey(
        "entries.Entry", verbose_name="条目", on_delete=models.CASCADE, related_name="curation_reviews"
    )
    teacher = models.ForeignKey(
        "accounts.User",
        verbose_name="教师",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="curation_reviews",
    )
    teacher_name = models.CharField("教师姓名快照", max_length=64, blank=True)
    content = models.TextField("评语")
    rating = models.PositiveSmallIntegerField("评分（1-5）", null=True, blank=True)
    is_published = models.BooleanField("公开展示", default=True)

    class Meta:
        db_table = "curation_reviews"
        verbose_name = "策展评语"
        verbose_name_plural = verbose_name
        unique_together = [("entry", "teacher")]
        indexes = [
            models.Index(fields=["is_published"], name="idx_curation_pub"),
        ]
