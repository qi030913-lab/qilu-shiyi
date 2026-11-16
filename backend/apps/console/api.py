"""管理控制台接口：平台运营概览（C1 骨架）。

权限：Router 级 AdminAuth，仅 role=admin 可访问；
匿名 401、学生/教师 403（错误码 forbidden_role）。
C2-C5 的用户/内容/运营/装修端点继续挂载在本 Router 上。
"""

from __future__ import annotations

from datetime import timedelta

from django.utils import timezone
from ninja import Router

from apps.accounts.models import AuditLog, User
from apps.common.api_security import AdminAuth
from apps.common.choices import ClaimStatus, CommentStatus, ReviewTaskStatus, UserRole
from apps.console.schemas import ConsoleSummaryOut
from apps.entries.models import Claim, Entry
from apps.interaction.models import Comment
from apps.reviews.models import ReviewTask
from apps.works.models import Work

router = Router(tags=["管理控制台"], auth=AdminAuth())


@router.get("/console/summary", response=ConsoleSummaryOut, summary="控制台全站规模与待办摘要")
def console_summary(request):
    week_ago = timezone.now() - timedelta(days=7)
    return {
        "users": User.objects.count(),
        "students": User.objects.filter(role=UserRole.STUDENT).count(),
        "teachers": User.objects.filter(role=UserRole.TEACHER).count(),
        "admins": User.objects.filter(role=UserRole.ADMIN).count(),
        "entries": Entry.objects.filter(deleted_at__isnull=True).count(),
        "works": Work.objects.filter(deleted_at__isnull=True).count(),
        "pendingReviews": ReviewTask.objects.filter(status=ReviewTaskStatus.PENDING).count(),
        "pendingClaims": Claim.objects.filter(status=ClaimStatus.PENDING).count(),
        "pendingComments": Comment.objects.filter(status=CommentStatus.PENDING).count(),
        "auditLogs7d": AuditLog.objects.filter(created_at__gte=week_ago).count(),
    }
