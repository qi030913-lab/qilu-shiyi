"""学生作品与数字展览。"""

from django.db import models

from apps.common.choices import EntryStatus, ExhibitionStatus, WorkType
from apps.common.models import SoftDeleteModel


class Work(SoftDeleteModel):
    title = models.CharField("标题", max_length=200)
    work_type = models.CharField("作品类型", max_length=16, choices=WorkType.choices)
    author = models.ForeignKey(
        "accounts.User",
        verbose_name="作者",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="works",
    )
    author_name = models.CharField("作者姓名快照", max_length=64, blank=True)
    school = models.CharField("学校", max_length=128, blank=True)
    class_name = models.CharField("班级", max_length=64, blank=True)
    # 封面由 WorkMedia.is_cover 标记，避免 works↔media 循环外键
    summary = models.CharField("摘要", max_length=500, blank=True)
    content = models.TextField("正文", blank=True)
    status = models.CharField(
        "状态", max_length=16, choices=EntryStatus.choices, default=EntryStatus.PENDING
    )
    featured = models.BooleanField("精选", default=False, db_index=True)
    view_count = models.PositiveIntegerField("浏览数", default=0)
    like_count = models.PositiveIntegerField("点赞数", default=0)
    source_course = models.CharField("来源课程", max_length=128, blank=True)
    # 沉淀机制：教师审核通过后可把作品"添加到条目"，此处记录转化出的文化条目
    entry = models.ForeignKey(
        "entries.Entry",
        verbose_name="沉淀条目",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="source_works",
    )
    is_synthetic = models.BooleanField("演示合成数据", default=False)

    class Meta:
        db_table = "works"
        verbose_name = "学生作品"
        verbose_name_plural = verbose_name
        indexes = [
            models.Index(fields=["work_type", "status"], name="idx_work_type_status"),
            models.Index(fields=["-created_at"], name="idx_work_created"),
        ]

    def __str__(self) -> str:  # pragma: no cover
        return self.title


class Exhibition(SoftDeleteModel):
    title = models.CharField("展览标题", max_length=200)
    description = models.TextField("展览说明", blank=True)
    cover = models.ForeignKey(
        "media.Media",
        verbose_name="封面",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="exhibitions",
    )
    curator = models.ForeignKey(
        "accounts.User",
        verbose_name="策展教师",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="curated_exhibitions",
    )
    status = models.CharField(
        "状态", max_length=16, choices=ExhibitionStatus.choices, default=ExhibitionStatus.DRAFT
    )
    started_at = models.DateField("开展日期", null=True, blank=True)
    ended_at = models.DateField("撤展日期", null=True, blank=True)

    class Meta:
        db_table = "exhibitions"
        verbose_name = "数字展览"
        verbose_name_plural = verbose_name

    def __str__(self) -> str:  # pragma: no cover
        return self.title


class ExhibitionItem(models.Model):
    exhibition = models.ForeignKey(Exhibition, on_delete=models.CASCADE, related_name="items")
    work = models.ForeignKey(Work, on_delete=models.CASCADE, related_name="exhibition_items")
    sort_order = models.PositiveIntegerField("排序", default=0)
    note = models.CharField("策展语", max_length=255, blank=True)

    class Meta:
        db_table = "exhibition_items"
        verbose_name = "展览作品"
        verbose_name_plural = verbose_name
        unique_together = [("exhibition", "work")]
        ordering = ["sort_order", "id"]
