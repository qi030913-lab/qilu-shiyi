"""审核任务与审核日志：学生投稿/作品 → 教师审核 → 发布/精选闭环。

目标对象用 target_type + target_id 多态引用，避免条目与作品各造一套流程。
"""

from django.db import models

from apps.common.choices import ReviewTargetType, ReviewTaskStatus
from apps.common.models import TimeStampedModel


class ReviewTask(TimeStampedModel):
    target_type = models.CharField("对象类型", max_length=16, choices=ReviewTargetType.choices)
    target_id = models.PositiveBigIntegerField("对象 ID")
    submitted_by = models.ForeignKey(
        "accounts.User",
        verbose_name="提交人",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="submitted_review_tasks",
    )
    assigned_to = models.ForeignKey(
        "accounts.User",
        verbose_name="审核教师",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_review_tasks",
    )
    status = models.CharField(
        "状态", max_length=20, choices=ReviewTaskStatus.choices, default=ReviewTaskStatus.PENDING, db_index=True
    )
    reason = models.CharField("提交说明", max_length=500, blank=True)
    handled_at = models.DateTimeField("处理时间", null=True, blank=True)

    class Meta:
        db_table = "review_tasks"
        verbose_name = "审核任务"
        verbose_name_plural = verbose_name
        indexes = [
            models.Index(fields=["target_type", "target_id"], name="idx_review_target"),
            models.Index(fields=["status", "-created_at"], name="idx_review_status_time"),
        ]

    def __str__(self) -> str:  # pragma: no cover
        return f"{self.get_target_type_display()}#{self.target_id} {self.get_status_display()}"


class ReviewLog(TimeStampedModel):
    task = models.ForeignKey(ReviewTask, verbose_name="审核任务", on_delete=models.CASCADE, related_name="logs")
    reviewer = models.ForeignKey(
        "accounts.User",
        verbose_name="审核人",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="review_logs",
    )
    action = models.CharField("动作", max_length=32)
    comment = models.TextField("审核意见", blank=True)

    class Meta:
        db_table = "review_logs"
        verbose_name = "审核日志"
        verbose_name_plural = verbose_name
        ordering = ["-created_at"]
