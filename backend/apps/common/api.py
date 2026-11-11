"""Ninja API 入口与健康检查。

各业务 app 在阶段 4/5 通过 `api.add_router(...)` 挂载自己的路由模块。
"""

from django.utils import timezone
from ninja import NinjaAPI, Schema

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
        "stage": "phase-0-scaffold",
    }
