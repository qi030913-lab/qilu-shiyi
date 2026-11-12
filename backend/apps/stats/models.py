"""教学数据：行为原始流、按日快照、需关注名单。

看板 7 图统一从 ActivitySnapshot 聚合，LearningEvent 保留明细供下钻。
"""

from django.db import models

from apps.common.choices import WatchLevel
from apps.common.models import TimeStampedModel


class LearningEvent(models.Model):
    """行为原始流：view/search/ask/submit/favorite/claim 等。"""

    user = models.ForeignKey(
        "accounts.User",
        verbose_name="用户",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="learning_events",
    )
    event_type = models.CharField("事件类型", max_length=32)
    target_type = models.CharField("对象类型", max_length=32, blank=True)
    target_id = models.CharField("对象 ID", max_length=64, blank=True)
    payload = models.JSONField("事件明细", default=dict, blank=True)
    created_at = models.DateTimeField("发生时间", auto_now_add=True, db_index=True)

    class Meta:
        db_table = "learning_events"
        verbose_name = "学习行为事件"
        verbose_name_plural = verbose_name
        indexes = [
            models.Index(fields=["event_type", "-created_at"], name="idx_event_type_time"),
            models.Index(fields=["user", "-created_at"], name="idx_event_user_time"),
        ]


class ActivitySnapshot(models.Model):
    """按日聚合快照：scope=platform/class/user，ref_id 对应范围主键。"""

    scope = models.CharField("统计范围", max_length=16)
    ref_id = models.PositiveBigIntegerField("范围 ID", default=0)
    stat_date = models.DateField("统计日期")
    metrics = models.JSONField("指标字典", default=dict)

    class Meta:
        db_table = "activity_snapshots"
        verbose_name = "活跃快照"
        verbose_name_plural = verbose_name
        unique_together = [("scope", "ref_id", "stat_date")]
        indexes = [
            models.Index(fields=["scope", "stat_date"], name="idx_snapshot_scope_date"),
        ]


class StudentWatchlist(TimeStampedModel):
    """教师需关注名单：个体使用曲线停滞预警等。"""

    teacher = models.ForeignKey(
        "accounts.User",
        verbose_name="教师",
        on_delete=models.CASCADE,
        related_name="watchlist_entries",
    )
    student = models.ForeignKey(
        "accounts.User",
        verbose_name="学生",
        on_delete=models.CASCADE,
        related_name="watchlist_marks",
    )
    level = models.CharField("关注级别", max_length=16, choices=WatchLevel.choices, default=WatchLevel.INFO)
    reason = models.CharField("原因", max_length=500)
    is_resolved = models.BooleanField("已解除", default=False)

    class Meta:
        db_table = "student_watchlist"
        verbose_name = "需关注名单"
        verbose_name_plural = verbose_name
        unique_together = [("teacher", "student")]
