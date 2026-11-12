"""统一业务异常：错误体与前端 ApiError（code/message/detail?）同构。

Ninja 默认 422 错误体是 {detail: [...]}，前端拦截器无法按 code 分支处理，
因此所有可预期错误统一抛 ApiError，由 api.py 注册的 exception_handler 收口。
"""

from __future__ import annotations


class ApiError(Exception):
    """业务异常基类。status 对应 HTTP 状态码，code 供前端程序化分支。"""

    def __init__(self, status: int, message: str, code: str = "error", detail: object | None = None) -> None:
        self.status = status
        self.message = message
        self.code = code
        self.detail = detail
        super().__init__(message)


def not_found(message: str = "资源不存在", code: str = "not_found") -> ApiError:
    return ApiError(404, message, code)


def unauthorized(message: str = "请先登录", code: str = "unauthorized") -> ApiError:
    return ApiError(401, message, code)


def forbidden(message: str = "没有操作权限", code: str = "forbidden") -> ApiError:
    return ApiError(403, message, code)


def validation(message: str = "请求参数不合法", code: str = "validation_error", detail: object = None) -> ApiError:
    return ApiError(422, message, code, detail)


def conflict(message: str = "资源状态冲突", code: str = "conflict") -> ApiError:
    return ApiError(409, message, code)
