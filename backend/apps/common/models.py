"""跨域共享的模型基类。

- TimeStampedModel：统一 created_at / updated_at
- SoftDeleteModel：软删除，deleted_at 为空即有效；查询默认由各业务层自行过滤，
  不挂自定义 manager，避免 Admin 与导入脚本出现“数据消失”的错觉。
"""

from django.db import models


class TimeStampedModel(models.Model):
    created_at = models.DateTimeField("创建时间", auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField("更新时间", auto_now=True)

    class Meta:
        abstract = True


class SoftDeleteModel(TimeStampedModel):
    deleted_at = models.DateTimeField("删除时间", null=True, blank=True, db_index=True)

    class Meta:
        abstract = True

    def soft_delete(self) -> None:
        from django.utils import timezone

        self.deleted_at = timezone.now()
        self.save(update_fields=["deleted_at", "updated_at"])
