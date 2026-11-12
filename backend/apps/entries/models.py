"""文化条目核心域。

9 张表中的 8 张（curation_reviews 落在 curation app）：
Entry / EntryTag / EntryTopic / EntryRelation / EntryRevision /
Claim / ClaimParticipant / EntryEmbedding。

坐标同样以 Decimal 入库，location_point 生成列 + SPATIAL 索引见迁移 0002；
ngram 全文索引（title, summary, content）同迁移，RunSQL 均带 reverse。
"""

from django.db import models

from apps.common.choices import ClaimStatus, EntryStatus, GeoPrecision
from apps.common.models import SoftDeleteModel, TimeStampedModel


class Entry(SoftDeleteModel):
    title = models.CharField("标题", max_length=200)
    category = models.ForeignKey(
        "taxonomy.Category",
        verbose_name="文化分类",
        on_delete=models.RESTRICT,
        related_name="entries",
    )
    # 未匹配地区时落省级兜底并在导入报告中显式列出，region 不允许为空以简化前端契约
    region = models.ForeignKey(
        "geo.Region",
        verbose_name="所属行政区",
        on_delete=models.RESTRICT,
        related_name="entries",
    )
    region_name = models.CharField("原始地区描述", max_length=200)
    location_lng = models.DecimalField("经度", max_digits=10, decimal_places=6)
    location_lat = models.DecimalField("纬度", max_digits=10, decimal_places=6)
    geo_precision = models.CharField(
        "坐标精度", max_length=16, choices=GeoPrecision.choices, default=GeoPrecision.CITY
    )

    summary = models.CharField("摘要", max_length=500)
    content = models.TextField("正文")
    status = models.CharField(
        "状态", max_length=16, choices=EntryStatus.choices, default=EntryStatus.DRAFT, db_index=True
    )

    tags = models.ManyToManyField("taxonomy.Tag", through="EntryTag", verbose_name="标签", blank=True)
    topics = models.ManyToManyField("taxonomy.Topic", through="EntryTopic", verbose_name="专题", blank=True)

    # 作者快照：docx 历史条目不建僵尸账号，author 留空只存姓名/学校/班级
    author = models.ForeignKey(
        "accounts.User",
        verbose_name="作者账号",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="authored_entries",
    )
    author_name = models.CharField("作者姓名", max_length=64, blank=True)
    school = models.CharField("学校", max_length=128, blank=True)
    class_name = models.CharField("班级", max_length=64, blank=True)

    # 导入幂等键：同一文档同一顺序号重跑只更新不新建
    source_doc = models.CharField("来源文档", max_length=255, blank=True, db_index=True)
    source_index = models.PositiveIntegerField("文档内序号", null=True, blank=True)
    source_course = models.CharField("来源课程", max_length=128, blank=True)
    original_category = models.CharField("素材原始分类", max_length=100, blank=True)
    # 解析留痕：如「由俗语与谚语合集拆分」「原文标注含视频素材（docx 内未嵌视频）」
    parser_note = models.CharField("解析备注", max_length=255, blank=True)

    # 封面由 EntryMedia.is_cover 标记，避免 entries↔media 循环外键
    view_count = models.PositiveIntegerField("浏览数", default=0)
    like_count = models.PositiveIntegerField("点赞数", default=0)
    favorite_count = models.PositiveIntegerField("收藏数", default=0)
    comment_count = models.PositiveIntegerField("评论数", default=0)

    is_synthetic = models.BooleanField("演示合成数据", default=False)

    class Meta:
        db_table = "entries"
        verbose_name = "文化条目"
        verbose_name_plural = verbose_name
        unique_together = [("source_doc", "source_index")]
        indexes = [
            models.Index(fields=["category", "status"], name="idx_entry_cat_status"),
            models.Index(fields=["region", "status"], name="idx_entry_region_status"),
            models.Index(fields=["-updated_at"], name="idx_entry_updated"),
            models.Index(fields=["-view_count"], name="idx_entry_views"),
        ]

    def __str__(self) -> str:  # pragma: no cover
        return self.title


class EntryTag(TimeStampedModel):
    entry = models.ForeignKey(Entry, on_delete=models.CASCADE, related_name="entry_tags")
    tag = models.ForeignKey("taxonomy.Tag", on_delete=models.CASCADE, related_name="entry_tags")

    class Meta:
        db_table = "entry_tags"
        verbose_name = "条目标签"
        verbose_name_plural = verbose_name
        unique_together = [("entry", "tag")]


class EntryTopic(TimeStampedModel):
    entry = models.ForeignKey(Entry, on_delete=models.CASCADE, related_name="entry_topics")
    topic = models.ForeignKey("taxonomy.Topic", on_delete=models.CASCADE, related_name="entry_topics")

    class Meta:
        db_table = "entry_topics"
        verbose_name = "条目专题"
        verbose_name_plural = verbose_name
        unique_together = [("entry", "topic")]


class EntryRelation(TimeStampedModel):
    """知识图谱边：一期由规则生成，关系图限 50 节点。"""

    RELATION_CHOICES = [
        ("related", "相关"),
        ("similar", "同类"),
        ("continuation", "续写"),
        ("origin", "源流"),
    ]

    from_entry = models.ForeignKey(Entry, on_delete=models.CASCADE, related_name="outgoing_relations")
    to_entry = models.ForeignKey(Entry, on_delete=models.CASCADE, related_name="incoming_relations")
    relation_type = models.CharField("关系类型", max_length=32, choices=RELATION_CHOICES, default="related")
    weight = models.PositiveSmallIntegerField("权重", default=1)

    class Meta:
        db_table = "entry_relations"
        verbose_name = "条目关系"
        verbose_name_plural = verbose_name
        unique_together = [("from_entry", "to_entry", "relation_type")]


class EntryRevision(TimeStampedModel):
    """续写版本：每次内容变更留痕，支持跨届续写链。"""

    entry = models.ForeignKey(Entry, on_delete=models.CASCADE, related_name="revisions")
    version = models.PositiveIntegerField("版本号")
    editor = models.ForeignKey(
        "accounts.User",
        verbose_name="编辑人",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="entry_revisions",
    )
    editor_name = models.CharField("编辑人姓名快照", max_length=64, blank=True)
    content = models.TextField("版本正文")
    change_note = models.CharField("变更说明", max_length=255, blank=True)

    class Meta:
        db_table = "entry_revisions"
        verbose_name = "条目版本"
        verbose_name_plural = verbose_name
        unique_together = [("entry", "version")]
        ordering = ["-version"]


class Claim(TimeStampedModel):
    """开放续写认领：学生认领条目后获得续写权限。"""

    entry = models.ForeignKey(Entry, verbose_name="认领条目", on_delete=models.CASCADE, related_name="claims")
    claimant = models.ForeignKey(
        "accounts.User",
        verbose_name="认领人",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="claims",
    )
    claimant_name = models.CharField("认领人姓名快照", max_length=64, blank=True)
    reason = models.CharField("申请理由", max_length=500, blank=True)
    status = models.CharField(
        "状态", max_length=16, choices=ClaimStatus.choices, default=ClaimStatus.PENDING, db_index=True
    )
    expires_at = models.DateTimeField("截止时间", null=True, blank=True)
    handled_at = models.DateTimeField("处理时间", null=True, blank=True)

    class Meta:
        db_table = "claims"
        verbose_name = "续写认领"
        verbose_name_plural = verbose_name
        indexes = [
            models.Index(fields=["status", "-created_at"], name="idx_claim_status_time"),
        ]


class ClaimParticipant(TimeStampedModel):
    """协同认领：一条认领允许多名学生参与。"""

    claim = models.ForeignKey(Claim, on_delete=models.CASCADE, related_name="participants")
    user = models.ForeignKey(
        "accounts.User", on_delete=models.CASCADE, related_name="claim_participations"
    )
    role = models.CharField("参与角色", max_length=32, default="member")

    class Meta:
        db_table = "claim_participants"
        verbose_name = "认领参与人"
        verbose_name_plural = verbose_name
        unique_together = [("claim", "user")]


class EntryEmbedding(TimeStampedModel):
    """向量预留：一期 LONGBLOB 存 mock 向量，二期可迁 Qdrant。"""

    entry = models.ForeignKey(Entry, on_delete=models.CASCADE, related_name="embeddings")
    model_name = models.CharField("向量模型", max_length=128)
    dim = models.PositiveIntegerField("维度")
    vector = models.BinaryField("向量字节", editable=True)

    class Meta:
        db_table = "entry_embeddings"
        verbose_name = "条目向量"
        verbose_name_plural = verbose_name
        unique_together = [("entry", "model_name")]
