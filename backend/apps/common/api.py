"""Ninja API 入口：统一异常收口 + 各业务 app 路由挂载。

Swagger / Redoc 由 Ninja 内置提供：/api/v1/docs、/api/v1/redoc。
"""

import logging

from django.core.exceptions import PermissionDenied
from django.http import Http404
from django.utils import timezone
from ninja import NinjaAPI, Schema
from ninja.errors import HttpError, ValidationError

from apps.common.api_errors import ApiError

logger = logging.getLogger("apps.api")

api = NinjaAPI(
    title="齐鲁拾遗 API",
    version="0.1.0",
    description="齐鲁乡土活态文化数字中枢——前后端一体 MVP 接口",
    urls_namespace="api_v1",
)


class HealthOut(Schema):
    status: str
    service: str
    time: str


@api.get("/health", response=HealthOut, summary="健康检查")
def health(request) -> dict:
    return {
        "status": "ok",
        "service": "qilu-shiyi",
        "time": timezone.now().isoformat(),
    }


@api.get("/version", summary="版本信息")
def version(request) -> dict:
    return {
        "name": "齐鲁拾遗",
        "version": "0.1.0",
        "stage": "phase-5-api",
    }


# ---------- 统一错误体：{code, message, detail?}，与前端 ApiError 同构 ----------
def _error_body(code: str, message: str, detail: object | None = None) -> dict:
    body = {"code": code, "message": message}
    if detail is not None:
        body["detail"] = detail
    return body


@api.exception_handler(ApiError)
def handle_api_error(request, exc: ApiError):
    return api.create_response(request, _error_body(exc.code, exc.message, exc.detail), status=exc.status)


@api.exception_handler(Http404)
def handle_django_404(request, exc):
    return api.create_response(request, _error_body("not_found", str(exc) or "资源不存在"), status=404)


@api.exception_handler(PermissionDenied)
def handle_permission_denied(request, exc):
    return api.create_response(request, _error_body("forbidden", str(exc) or "没有操作权限"), status=403)


@api.exception_handler(HttpError)
def handle_ninja_http_error(request, exc: HttpError):
    code = {401: "unauthorized", 403: "forbidden", 404: "not_found", 409: "conflict"}.get(
        exc.status_code, "http_error"
    )
    return api.create_response(request, _error_body(code, str(exc)), status=exc.status_code)


@api.exception_handler(ValidationError)
def handle_validation(request, exc: ValidationError):
    return api.create_response(
        request,
        _error_body("validation_error", "请求参数不合法", detail=exc.errors),
        status=422,
    )


@api.exception_handler(Exception)
def handle_unexpected(request, exc: Exception):
    # 未预期异常（DataError/IntegrityError 等）统一 JSON 500，避免泄漏 HTML 调试页
    logger.exception("未预期异常: %s", exc)
    return api.create_response(
        request,
        _error_body("internal_error", "服务器内部错误，请稍后重试"),
        status=500,
    )


# ---------- 业务路由挂载（路径与前端 src/api 契约一一对应） ----------
from apps.accounts.api import router as accounts_router
from apps.ai.api import router as ai_router
from apps.console.api import router as console_router
from apps.entries.api import router as entries_router
from apps.geo.api import router as geo_router
from apps.media.api import router as media_router
from apps.siteops.api import router as siteops_router
from apps.stats.api import router as stats_router
from apps.taxonomy.api import router as taxonomy_router
from apps.works.api import router as works_router
from apps.workspace.api import router as workspace_router
from apps.workspace.classes import router as class_router
from apps.workspace.teaching import router as teaching_router

api.add_router("", accounts_router)
api.add_router("", geo_router)
api.add_router("", taxonomy_router)
api.add_router("", entries_router)
api.add_router("", media_router)
api.add_router("", siteops_router)
api.add_router("", works_router)
api.add_router("", stats_router)
api.add_router("", ai_router)
api.add_router("", workspace_router)
api.add_router("", teaching_router)
api.add_router("", class_router)
api.add_router("", console_router)
