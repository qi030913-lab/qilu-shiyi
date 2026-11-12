"""用户互动：收藏、点赞、评论（含续写型评论与楼中楼）。"""

from django.db import models

from apps.common.choices import CommentStatus, CommentType
from apps.common.models import TimeStampedModel


class Favorite(TimeStampedModel):
    user = models.ForeignKey("accounts.User", on_delete=models.CASCADE, related_name="favorites")
    entry = models.ForeignKey("entries.Entry", on_delete=models.CASCADE, related_name="favorites")

    class Meta:
        db_table = "favorites"
        verbose_name = "收藏"
        verbose_name_plural = verbose_name
        unique_together = [("user", "entry")]


class Like(TimeStampedModel):
    user = models.ForeignKey("accounts.User", on_delete=models.CASCADE, related_name="likes")
    entry = models.ForeignKey("entries.Entry", on_delete=models.CASCADE, related_name="likes")

    class Meta:
        db_table = "likes"
        verbose_name = "点赞"
        verbose_name_plural = verbose_name
        unique_together = [("user", "entry")]


class Comment(TimeStampedModel):
    entry = models.ForeignKey("entries.Entry", on_delete=models.CASCADE, related_name="comments")
    user = models.ForeignKey(
        "accounts.User", on_delete=models.SET_NULL, null=True, blank=True, related_name="comments"
    )
    # 未登录快照场景保留作者名字段；登录用户默认取 user.display_name
    author_name = models.CharField("作者姓名快照", max_length=64, blank=True)
    type = models.CharField(
        "评论类型", max_length=16, choices=CommentType.choices, default=CommentType.COMMENT
    )
    parent = models.ForeignKey(
        "self", verbose_name="父评论", on_delete=models.CASCADE, null=True, blank=True, related_name="replies"
    )
    content = models.TextField("内容")
    status = models.CharField(
        "状态", max_length=16, choices=CommentStatus.choices, default=CommentStatus.VISIBLE
    )
    like_count = models.PositiveIntegerField("点赞数", default=0)

    class Meta:
        db_table = "comments"
        verbose_name = "评论"
        verbose_name_plural = verbose_name
        indexes = [
            models.Index(fields=["entry", "-created_at"], name="idx_comment_entry_time"),
            models.Index(fields=["status"], name="idx_comment_status"),
        ]

    def __str__(self) -> str:  # pragma: no cover
        return f"{self.author_name or self.user}: {self.content[:20]}"
