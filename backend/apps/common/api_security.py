"""Bearer JWT 认证与角色权限基类。

不引入第三方 JWT 依赖：HS256 = HMAC-SHA256(SECRET_KEY, header.payload)，
标准库 hmac/base64/json 即可完成，python:3.12-slim 镜像零额外安装。
令牌载荷：sub=用户 id、username、role、iat、exp。

权限类（在路由上按 auth= 选用）：
- OptionalBearer：匿名可访问，带令牌则填充 request.auth
- BearerAuth：必须登录，缺失/失效 401
- TeacherAuth / AdminAuth：角色不足 403
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import time

from django.conf import settings
from ninja.security import HttpBearer

from apps.accounts.models import User
from apps.common.api_errors import forbidden, unauthorized
from apps.common.choices import UserRole


def _b64encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64decode(encoded: str) -> bytes:
    return base64.urlsafe_b64decode(encoded + "=" * (-len(encoded) % 4))


def issue_token(user: User, ttl: int | None = None) -> str:
    """为用户签发 JWT。"""
    now = int(time.time())
    header = {"alg": "HS256", "typ": "JWT"}
    payload = {
        "sub": user.id,
        "username": user.username,
        "role": user.role,
        "iat": now,
        "exp": now + (settings.API_TOKEN_TTL_SECONDS if ttl is None else ttl),
    }
    head = _b64encode(json.dumps(header, separators=(",", ":"), sort_keys=True).encode())
    body = _b64encode(json.dumps(payload, separators=(",", ":"), sort_keys=True).encode())
    signing_input = f"{head}.{body}".encode()
    signature = hmac.new(settings.SECRET_KEY.encode(), signing_input, hashlib.sha256).digest()
    return f"{head}.{body}.{_b64encode(signature)}"


def decode_token(token: str) -> dict:
    """校验并解码 JWT，任何失败都转 401 ApiError（不向客户端区分原因）。"""
    try:
        head_b64, body_b64, sig_b64 = token.split(".")
    except ValueError as exc:
        raise unauthorized("令牌格式不正确", "invalid_token") from exc

    signing_input = f"{head_b64}.{body_b64}".encode()
    expected = hmac.new(settings.SECRET_KEY.encode(), signing_input, hashlib.sha256).digest()
    if not hmac.compare_digest(expected, _b64decode(sig_b64)):
        raise unauthorized("令牌签名无效", "invalid_token")

    try:
        payload = json.loads(_b64decode(body_b64))
    except (ValueError, json.JSONDecodeError) as exc:
        raise unauthorized("令牌内容无法解析", "invalid_token") from exc

    if int(payload.get("exp", 0)) < int(time.time()):
        raise unauthorized("登录已过期，请重新登录", "token_expired")
    return payload


class OptionalBearer(HttpBearer):
    """匿名通过（request.auth=None）；带合法令牌时 request.auth 为 User。"""

    def authenticate(self, request, token: str) -> User | None:
        payload = decode_token(token)
        user = User.objects.filter(id=payload.get("sub"), is_active=True).first()
        if user is None:
            raise unauthorized("账号不存在或已停用", "user_inactive")
        return user


class BearerAuth(OptionalBearer):
    """强制登录。"""

    def __call__(self, request):
        user = super().__call__(request)
        if user is None:
            raise unauthorized()
        return user


class TeacherAuth(BearerAuth):
    """教师或管理员。"""

    def authenticate(self, request, token: str) -> User:
        user = super().authenticate(request, token)
        if user.role not in (UserRole.TEACHER, UserRole.ADMIN):
            raise forbidden("该操作需要教师身份", "forbidden_role")
        return user


class AdminAuth(BearerAuth):
    """仅管理员。"""

    def authenticate(self, request, token: str) -> User:
        user = super().authenticate(request, token)
        if user.role != UserRole.ADMIN:
            raise forbidden("该操作需要管理员身份", "forbidden_role")
        return user
