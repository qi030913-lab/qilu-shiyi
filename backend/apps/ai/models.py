"""AI 会话：会话、消息、引用卡。

消息表 content 建 ngram FULLTEXT（迁移 0002 RunSQL），供提问词云与检索分析；
一期为 mock 应答，LLM 接入仅切环境变量，表结构不变。
"""

from django.db import models

from apps.common.models import TimeStampedModel


class AiConversation(TimeStampedModel):
    user = models.ForeignKey(
        "accounts.User",
        verbose_name="用户",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="ai_conversations",
    )
    title = models.CharField("会话标题", max_length=200, blank=True)
    message_count = models.PositiveIntegerField("消息数", default=0)

    class Meta:
        db_table = "ai_conversations"
        verbose_name = "AI 会话"
        verbose_name_plural = verbose_name
        indexes = [
            models.Index(fields=["-updated_at"], name="idx_aiconv_updated"),
        ]

    def __str__(self) -> str:  # pragma: no cover
        return self.title or f"会话#{self.pk}"


class AiMessage(TimeStampedModel):
    conversation = models.ForeignKey(
        AiConversation, verbose_name="会话", on_delete=models.CASCADE, related_name="messages"
    )
    role = models.CharField("角色", max_length=16)  # user / assistant
    content = models.TextField("内容")
    feedback = models.CharField("有用反馈", max_length=8, blank=True, default="", db_default="")  # "" / up / down

    class Meta:
        db_table = "ai_messages"
        verbose_name = "AI 消息"
        verbose_name_plural = verbose_name
        indexes = [
            models.Index(fields=["conversation", "-created_at"], name="idx_aimsg_conv_time"),
        ]


class AiCitation(models.Model):
    """回答引用的条目卡，点击直达条目详情。"""

    message = models.ForeignKey(
        AiMessage, verbose_name="消息", on_delete=models.CASCADE, related_name="citations"
    )
    entry = models.ForeignKey(
        "entries.Entry",
        verbose_name="引用条目",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="ai_citations",
    )
    title = models.CharField("标题快照", max_length=200)
    snippet = models.CharField("摘要片段", max_length=500, blank=True)
    position = models.PositiveSmallIntegerField("引用顺序", default=0)

    class Meta:
        db_table = "ai_citations"
        verbose_name = "AI 引用"
        verbose_name_plural = verbose_name
        ordering = ["position", "id"]
