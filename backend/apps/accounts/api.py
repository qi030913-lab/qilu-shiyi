"""认证与当前用户：/auth/login、/auth/register、/users/me 及个人中心数据。"""

from __future__ import annotations

from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from django.utils import timezone
from ninja import Router

from apps.accounts.models import Notification, User
from apps.accounts.schemas import (
    AuthResult,
    LoginIn,
    MeStatsOut,
    MyCommentOut,
    NotificationOut,
    ReadAllOut,
    RegisterIn,
    UserOut,
)
from apps.common.api_errors import ApiError, conflict, not_found
from apps.common.api_schemas import PageResult, iso, paginate
from apps.common.api_security import BearerAuth, issue_token
from apps.common.choices import VISIBLE_ENTRY_STATUSES as VISIBLE_ENTRY
from apps.common.choices import UserRole
from apps.entries.models import Claim, Entry
from apps.entries.schemas import EntrySummaryOut
from apps.interaction.models import Comment, Favorite
from apps.works.models import Work
from apps.works.schemas import WorkOut

router = Router(tags=["认证与用户"])

PROFILE_ENTRY_QS = (
    Entry.objects.select_related("category", "region")
    .prefetch_related("entry_tags__tag", "media_list__media")
)

# 自助注册仅开放学生：教师/管理员掌握审核与治理权限，须由管理员在控制台创建，避免自助提权
SELF_REGISTER_ROLES = {UserRole.STUDENT}


def _auth_result(user: User) -> dict:
    return {"token": issue_token(user), "user": UserOut.from_orm_user(user)}


@router.post("/auth/login", response=AuthResult, summary="账号密码登录，返回 JWT")
def login(request, payload: LoginIn):
    user = authenticate(username=payload.username, password=payload.password)
    if user is None or not user.is_active:
        raise ApiError(401, "用户名或密码不正确", "bad_credentials")
    return _auth_result(user)


@router.post("/auth/register", response=AuthResult, summary="自助注册（仅学生；教师由管理员创建）")
def register(request, payload: RegisterIn):
    if User.objects.filter(username=payload.username).exists():
        raise conflict("该用户名已被注册", "username_taken")
    if payload.role not in {r.value for r in SELF_REGISTER_ROLES}:
        raise ApiError(422, "自助注册仅支持学生身份，教师账号请联系管理员开通", "role_not_allowed")

    # 复用 Django 密码强度校验，不通过时转统一错误体
    try:
        validate_password(payload.password)
    except Exception as exc:  # Django ValidationError 类型不在此层枚举
        raise ApiError(422, "密码强度不足", "weak_password", detail=list(exc.messages)) from exc

    user = User(
        username=payload.username,
        display_name=payload.displayName or payload.username,
        role=payload.role,
        school=(payload.school or "").strip(),
        college=(payload.college or "").strip(),
        class_name=(payload.className or "").strip(),
    )
    user.set_password(payload.password)
    user.save()
    return _auth_result(user)


@router.get("/users/me", response=UserOut, auth=BearerAuth(), summary="当前登录用户")
def me(request):
    return UserOut.from_orm_user(request.auth)


# ---------- 个人中心：收藏/投稿/作品/评论/计数 ----------
@router.get("/users/me/favorites", response=PageResult[EntrySummaryOut], auth=BearerAuth(),
            summary="我的收藏（仅仍可见的条目）")
def my_favorites(request, page: int = 1, pageSize: int = 9):
    qs = PROFILE_ENTRY_QS.filter(
        favorites__user=request.auth, deleted_at__isnull=True, status__in=VISIBLE_ENTRY
    ).order_by("-favorites__created_at")
    return paginate(qs, page, pageSize, EntrySummaryOut.from_entry)


@router.get("/users/me/submissions", response=PageResult[EntrySummaryOut], auth=BearerAuth(),
            summary="我的投稿（含待审/驳回，带审核状态）")
def my_submissions(request, page: int = 1, pageSize: int = 9):
    qs = PROFILE_ENTRY_QS.filter(author=request.auth, deleted_at__isnull=True).order_by("-created_at")
    return paginate(qs, page, pageSize, EntrySummaryOut.from_entry)


@router.get("/users/me/works", response=PageResult[WorkOut], auth=BearerAuth(), summary="我的作品（全状态）")
def my_works(request, page: int = 1, pageSize: int = 9):
    qs = (
        Work.objects.filter(author=request.auth, deleted_at__isnull=True)
        .select_related("author")
        .prefetch_related("media_list__media")
        .order_by("-created_at")
    )
    return paginate(qs, page, pageSize, WorkOut.from_work)


@router.get("/users/me/comments", response=list[MyCommentOut], auth=BearerAuth(), summary="我的评论与续写")
def my_comments(request):
    comments = (
        Comment.objects.filter(user=request.auth)
        .select_related("entry")
        .order_by("-created_at")[:100]
    )
    return [
        MyCommentOut(
            id=comment.id,
            entryId=comment.entry_id,
            entryTitle=comment.entry.title,
            type=comment.type,
            content=comment.content,
            status=comment.status,
            createdAt=iso(comment.created_at),
        )
        for comment in comments
    ]


@router.get("/users/me/stats", response=MeStatsOut, auth=BearerAuth(), summary="个人中心六指标")
def my_stats(request):
    user = request.auth
    return MeStatsOut(
        favorites=Favorite.objects.filter(user=user).count(),
        submissions=Entry.objects.filter(author=user, deleted_at__isnull=True).count(),
        works=Work.objects.filter(author=user, deleted_at__isnull=True).count(),
        comments=Comment.objects.filter(user=user).count(),
        claims=Claim.objects.filter(claimant=user).count(),
        unreadNotifications=Notification.objects.filter(user=user, read_at__isnull=True).count(),
    )


# ---------- 站内通知 ----------
def _notification_out(note: Notification) -> NotificationOut:
    return NotificationOut(
        id=note.id,
        category=note.category,
        title=note.title,
        content=note.content,
        link=note.link,
        isRead=note.read_at is not None,
        createdAt=iso(note.created_at),
    )


@router.get("/notifications", response=PageResult[NotificationOut], auth=BearerAuth(), summary="我的站内通知")
def list_notifications(request, page: int = 1, pageSize: int = 10):
    qs = Notification.objects.filter(user=request.auth).order_by("-created_at")
    return paginate(qs, page, pageSize, _notification_out)


@router.post("/notifications/{notification_id}/read", response=NotificationOut, auth=BearerAuth(),
             summary="标记单条通知已读")
def read_notification(request, notification_id: int):
    note = Notification.objects.filter(id=notification_id, user=request.auth).first()
    if note is None:
        raise not_found("通知不存在", "notification_not_found")
    if note.read_at is None:
        note.read_at = timezone.now()
        note.save(update_fields=["read_at", "updated_at"])
    return _notification_out(note)


@router.post("/notifications/read-all", response=ReadAllOut, auth=BearerAuth(), summary="全部通知标记已读")
def read_all_notifications(request):
    updated = Notification.objects.filter(user=request.auth, read_at__isnull=True).update(
        read_at=timezone.now()
    )
    return ReadAllOut(updated=updated)
