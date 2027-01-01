"""管理控制台接口：平台运营概览、用户权限管理、审计查询。

权限：Router 级 AdminAuth，仅 role=admin 可访问；
匿名 401、学生/教师 403（错误码 forbidden_role）。
C3 内容治理按域拆在 console/entries.py、console/taxonomy.py、
console/exhibitions.py 三个同权子 Router，于本文件末尾嵌套挂载；
C4-C5 的站点运营/装修端点继续沿用同一挂载方式。
"""

from __future__ import annotations

from datetime import datetime, timedelta

from django.contrib.auth.password_validation import validate_password
from django.db.models import Q
from django.utils import timezone
from ninja import Router

from apps.accounts.models import AuditLog, User
from apps.accounts.services import record_audit
from apps.common.api_errors import ApiError, conflict, not_found, validation
from apps.common.api_schemas import PageResult, paginate
from apps.common.api_security import AdminAuth
from apps.common.choices import ClaimStatus, CommentStatus, ReviewTaskStatus, UserRole
from apps.console.schemas import (
    AuditLogOut,
    ConsoleSummaryOut,
    ConsoleUserCreateIn,
    ConsoleUserOut,
    ConsoleUserUpdateIn,
)
from apps.entries.models import Claim, Entry
from apps.interaction.models import Comment
from apps.reviews.models import ReviewTask
from apps.works.models import Work

router = Router(tags=["管理控制台"], auth=AdminAuth())


def _client_ip(request) -> str | None:
    return request.META.get("REMOTE_ADDR")


# ---------- C1：概览摘要 ----------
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


# ---------- C2：用户管理 ----------
@router.get("/console/users", response=PageResult[ConsoleUserOut], summary="用户分页检索（角色/状态/关键词筛选）")
def console_users(request, page: int = 1, pageSize: int = 10, role: str | None = None,
                  status: str | None = None, keyword: str | None = None):
    qs = User.objects.all().order_by("-created_at")
    if role:
        qs = qs.filter(role=role)
    if status == "active":
        qs = qs.filter(is_active=True)
    elif status == "inactive":
        qs = qs.filter(is_active=False)
    keyword = (keyword or "").strip()
    if keyword:
        qs = qs.filter(Q(username__icontains=keyword) | Q(display_name__icontains=keyword))
    return paginate(qs, page, pageSize, ConsoleUserOut.from_user)


@router.post("/console/users", response=ConsoleUserOut, summary="管理员创建账号（admin 账号唯一来源）")
def console_create_user(request, payload: ConsoleUserCreateIn):
    username = payload.username.strip()
    if not username:
        raise validation("用户名不能为空", "username_required")
    if User.objects.filter(username=username).exists():
        raise conflict("该用户名已被注册", "username_taken")
    if payload.role not in UserRole.values:
        raise ApiError(422, "角色仅支持 student/teacher/admin", "role_not_allowed")

    # 复用 Django 密码强度校验，不通过时转统一错误体（与自助注册同口径）
    try:
        validate_password(payload.password)
    except Exception as exc:  # Django ValidationError 类型不在此层枚举
        raise ApiError(422, "密码强度不足", "weak_password", detail=list(exc.messages)) from exc

    user = User(
        username=username,
        display_name=(payload.displayName or username).strip(),
        role=payload.role,
        school=payload.school or "",
        class_name=payload.className or "",
    )
    user.set_password(payload.password)
    user.save()
    record_audit(
        request.auth, "user_create", "user", user.id,
        {"username": user.username, "role": user.role}, ip=_client_ip(request),
    )
    return ConsoleUserOut.from_user(user)


# 资料字段：schema 名 → ORM 名
_PROFILE_FIELDS = (("displayName", "display_name"), ("school", "school"), ("className", "class_name"))


@router.patch("/console/users/{user_id}", response=ConsoleUserOut, summary="管理员修正用户：角色/停用/资料")
def console_update_user(request, user_id: int, payload: ConsoleUserUpdateIn):
    user = User.objects.filter(id=user_id).first()
    if user is None:
        raise not_found("用户不存在", "user_not_found")

    data = payload.model_dump(exclude_unset=True)
    if not data:
        raise validation("没有需要更新的字段", "empty_update")

    changes: dict = {}
    admin = request.auth

    # 角色变更：禁止管理员自降权（防止最后一个管理员把自己锁在门外）
    if data.get("role") is not None:
        new_role = data["role"]
        if new_role not in UserRole.values:
            raise ApiError(422, "角色仅支持 student/teacher/admin", "role_not_allowed")
        if user.id == admin.id and new_role != UserRole.ADMIN:
            raise conflict("不能变更自己的管理员角色", "self_demote_forbidden")
        if new_role != user.role:
            changes["role"] = {"from": user.role, "to": new_role}
            user.role = new_role

    # 停用/启用：禁止管理员自停用
    if data.get("isActive") is not None:
        is_active = data["isActive"]
        if user.id == admin.id and is_active is False:
            raise conflict("不能停用当前登录的自己", "self_deactivate_forbidden")
        if is_active != user.is_active:
            changes["isActive"] = {"from": user.is_active, "to": is_active}
            user.is_active = is_active

    # 资料修正：空串/None 统一落空串，与模型 blank 口径一致
    for schema_name, model_attr in _PROFILE_FIELDS:
        if schema_name in data and data[schema_name] is not None:
            new_value = data[schema_name].strip()
            old_value = getattr(user, model_attr)
            if new_value != old_value:
                changes[schema_name] = {"from": old_value, "to": new_value}
                setattr(user, model_attr, new_value)

    if changes:
        user.save()
        record_audit(admin, "user_update", "user", user.id, {"changes": changes}, ip=_client_ip(request))
    return ConsoleUserOut.from_user(user)


# ---------- C2：审计日志 ----------
@router.get("/console/audit-logs", response=PageResult[AuditLogOut],
            summary="审计日志分页检索（操作人/动作/对象类型/时间区间）")
def console_audit_logs(request, page: int = 1, pageSize: int = 10, actorId: int | None = None,
                       action: str | None = None, targetType: str | None = None,
                       dateFrom: datetime | None = None, dateTo: datetime | None = None):
    qs = AuditLog.objects.select_related("actor").order_by("-created_at", "-id")
    if actorId is not None:
        qs = qs.filter(actor_id=actorId)
    if action:
        qs = qs.filter(action=action)
    if targetType:
        qs = qs.filter(target_type=targetType)
    # USE_TZ=True：查询参数解析出的 naive datetime 按当前时区补 aware 再过滤
    if dateFrom is not None:
        qs = qs.filter(created_at__gte=_as_aware(dateFrom))
    if dateTo is not None:
        qs = qs.filter(created_at__lte=_as_aware(dateTo))
    return paginate(qs, page, pageSize, AuditLogOut.from_log)


def _as_aware(value: datetime) -> datetime:
    if timezone.is_naive(value):
        return timezone.make_aware(value)
    return value


# ---------- C3：内容治理子路由（同 AdminAuth，按域分文件挂载，路径不变） ----------
from apps.console.entries import router as entries_router
from apps.console.exhibitions import router as exhibitions_router
from apps.console.home_background import router as home_background_router
from apps.console.landmarks import router as landmarks_console_router
from apps.console.layout import router as layout_console_router
from apps.console.siteops import router as siteops_console_router
from apps.console.taxonomy import router as taxonomy_router

router.add_router("", entries_router)
router.add_router("", taxonomy_router)
router.add_router("", exhibitions_router)

# ---------- C4：站点运营（公告/AI 内容） ----------
router.add_router("", siteops_console_router)

# ---------- C5：站点装修（SiteLayout 双 JSON 树） ----------
router.add_router("", layout_console_router)

# ---------- 地图组件运营（城市代表图标 / 点景插画） ----------
router.add_router("", landmarks_console_router)

# ---------- 首页背景运营（内置预设 / 自定义底图） ----------
router.add_router("", home_background_router)
