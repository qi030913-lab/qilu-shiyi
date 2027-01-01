"""分类词表：七大文化分类、标签、专题、来源课程。

Category 以 key 为主键，与前端 categoryKey 同构；
docx 原始分类名保留在 Entry.original_category，映射表见 importers/mapping.py。
"""

from django.db import models

from apps.common.models import TimeStampedModel


class Category(models.Model):
    key = models.CharField("分类键", max_length=32, primary_key=True)
    label = models.CharField("中文名", max_length=32, unique=True)
    subtitle = models.CharField("副标", max_length=128, blank=True)
    cover = models.ForeignKey(
        "media.Media",
        verbose_name="首页入口封面",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="category_covers",
        help_text="首页 home-cats 分类入口卡片的自定义封面；为空时回落前端内置分类图",
    )
    sort_order = models.PositiveIntegerField("排序", default=0)
    parent = models.ForeignKey(
        "self",
        verbose_name="父分类",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="children",
    )
    is_active = models.BooleanField("启用", default=True)

    class Meta:
        db_table = "categories"
        verbose_name = "文化分类"
        verbose_name_plural = verbose_name
        ordering = ["sort_order", "key"]

    def __str__(self) -> str:  # pragma: no cover
        return self.label


class Tag(TimeStampedModel):
    name = models.CharField("标签名", max_length=64, unique=True)

    class Meta:
        db_table = "tags"
        verbose_name = "标签"
        verbose_name_plural = verbose_name
        ordering = ["name"]

    def __str__(self) -> str:  # pragma: no cover
        return self.name


class Topic(models.Model):
    """横向专题：黄河 / 运河 / 红色文化。"""

    key = models.CharField("专题键", max_length=32, primary_key=True)
    label = models.CharField("中文名", max_length=32)
    sort_order = models.PositiveIntegerField("排序", default=0)
    is_active = models.BooleanField("启用", default=True)

    class Meta:
        db_table = "topics"
        verbose_name = "专题"
        verbose_name_plural = verbose_name
        ordering = ["sort_order", "key"]

    def __str__(self) -> str:  # pragma: no cover
        return self.label


class Course(TimeStampedModel):
    """来源课程，例如《齐鲁历史与文化》。"""

    name = models.CharField("课程名称", max_length=128, unique=True)
    school = models.CharField("开课单位", max_length=128, blank=True)
    sort_order = models.PositiveIntegerField("排序", default=0)

    class Meta:
        db_table = "courses"
        verbose_name = "来源课程"
        verbose_name_plural = verbose_name
        ordering = ["sort_order", "name"]

    def __str__(self) -> str:  # pragma: no cover
        return self.name
