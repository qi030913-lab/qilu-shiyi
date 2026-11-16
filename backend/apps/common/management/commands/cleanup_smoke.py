"""阶段 6 冒烟清场命令：删除 scripts/smoke_phase6_review.py 产生的落库数据。

清理口径（只动冒烟数据与合成账号的衍生物，docx 真实条目永不触碰）：
- 标题前缀「冒烟条目-」的投稿条目，及其多态 ReviewTask/ReviewLog；
- 申请理由前缀「冒烟」的续写认领（ClaimParticipant 级联）；
- 标题前缀「冒烟公告-」「冒烟Banner-」的 C4 站点运营数据；
- 合成账号名下的站内通知与审计日志（真实用户的数据不在清场范围）。
种子作品/评论的状态变更由随后重跑 seed_demo 统一恢复。

用法：
    python manage.py cleanup_smoke
    python manage.py seed_demo   # 重建演示工厂，恢复 166 条目基线
"""

from __future__ import annotations

from django.core.management.base import BaseCommand
from django.db import transaction

from apps.accounts.models import AuditLog, Notification
from apps.entries.models import Claim, Entry
from apps.reviews.models import ReviewLog, ReviewTask
from apps.siteops.models import Announcement, Banner

SMOKE_ENTRY_PREFIX = "冒烟条目-"
SMOKE_CLAIM_PREFIX = "冒烟"
SMOKE_ANNOUNCEMENT_PREFIX = "冒烟公告-"
SMOKE_BANNER_PREFIX = "冒烟Banner-"


class Command(BaseCommand):
    help = "清退阶段 6 审核闭环冒烟数据（不影响 docx 导入的真实条目）"

    @transaction.atomic
    def handle(self, *args, **options) -> None:
        # 1. 冒烟认领（ClaimParticipant 随外键级联）
        claim_qs = Claim.objects.filter(reason__startswith=SMOKE_CLAIM_PREFIX)
        claim_count = claim_qs.count()
        claim_qs.delete()

        # 2. 冒烟投稿条目：ReviewTask 是多态 target_id 无外键，需先手动清审核单
        entry_qs = Entry.objects.filter(title__startswith=SMOKE_ENTRY_PREFIX)
        entry_ids = list(entry_qs.values_list("id", flat=True))
        entry_count = len(entry_ids)
        task_qs = ReviewTask.objects.filter(target_type="entry", target_id__in=entry_ids)
        log_count = ReviewLog.objects.filter(task__in=task_qs).count()
        task_count = task_qs.count()
        task_qs.delete()  # ReviewLog 随 task 级联，log_count 仅用于报告
        entry_qs.delete()  # 标签/互动等从属行随外键级联

        # 3. C4 站点运营冒烟数据：公告/Banner（其审计行随第 4 步合成账号清场一并删除）
        ann_qs = Announcement.objects.filter(title__startswith=SMOKE_ANNOUNCEMENT_PREFIX)
        ann_count = ann_qs.count()
        ann_qs.delete()
        banner_qs = Banner.objects.filter(title__startswith=SMOKE_BANNER_PREFIX)
        banner_count = banner_qs.count()
        banner_qs.delete()

        # 4. 合成账号衍生物：通知/审计（真实用户行不受影响）
        notif_count = Notification.objects.filter(user__is_synthetic=True).count()
        Notification.objects.filter(user__is_synthetic=True).delete()
        audit_count = AuditLog.objects.filter(actor__is_synthetic=True).count()
        AuditLog.objects.filter(actor__is_synthetic=True).delete()

        self.stdout.write(self.style.SUCCESS(
            f"冒烟清场完成：条目 {entry_count}、审核单 {task_count}（日志 {log_count}）、"
            f"认领 {claim_count}、公告 {ann_count}、Banner {banner_count}、"
            f"通知 {notif_count}、审计 {audit_count}"
        ))
        self.stdout.write("下一步：python manage.py seed_demo 重建演示工厂，恢复作品/评论/快照基线")
