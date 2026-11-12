"""认证与当前用户：/auth/login、/auth/register、/users/me。"""

from __future__ import annotations

from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from ninja import Router

from apps.accounts.models import User
from apps.accounts.schemas import AuthResult, LoginIn, RegisterIn, UserOut
from apps.common.api_errors import ApiError, conflict
from apps.common.api_security import BearerAuth, issue_token
from apps.common.choices import UserRole

router = Router(tags=["认证与用户"])

# 自助注册只开放学生/教师；管理员只能由超管在 Admin 内创建
SELF_REGISTER_ROLES = {UserRole.STUDENT, UserRole.TEACHER}


def _auth_result(user: User) -> dict:
    return {"token": issue_token(user), "user": UserOut.from_orm_user(user)}


@router.post("/auth/login", response=AuthResult, summary="账号密码登录，返回 JWT")
def login(request, payload: LoginIn):
    user = authenticate(username=payload.username, password=payload.password)
    if user is None or not user.is_active:
        raise ApiError(401, "用户名或密码不正确", "bad_credentials")
    return _auth_result(user)


@router.post("/auth/register", response=AuthResult, summary="自助注册（学生/教师）")
def register(request, payload: RegisterIn):
    if User.objects.filter(username=payload.username).exists():
        raise conflict("该用户名已被注册", "username_taken")
    if payload.role not in {r.value for r in SELF_REGISTER_ROLES}:
        raise ApiError(422, "注册角色仅支持 student/teacher", "role_not_allowed")

    # 复用 Django 密码强度校验，不通过时转统一错误体
    try:
        validate_password(payload.password)
    except Exception as exc:  # Django ValidationError 类型不在此层枚举
        raise ApiError(422, "密码强度不足", "weak_password", detail=list(exc.messages)) from exc

    user = User(
        username=payload.username,
        display_name=payload.displayName or payload.username,
        role=payload.role,
        school=payload.school or "",
        class_name=payload.className or "",
    )
    user.set_password(payload.password)
    user.save()
    return _auth_result(user)


@router.get("/users/me", response=UserOut, auth=BearerAuth(), summary="当前登录用户")
def me(request):
    return UserOut.from_orm_user(request.auth)
