"""一期 Celery 任务集。

业务链路一期全部同步完成（缩略图、AI 摘要、向量写入等异步化随二期真实
LLM / 对象存储接入），这里先落地两个真实可用的任务：

- ``celery_ping``：worker 存活探针，验证 broker → worker → result 全链路
- ``run_smoke_cleanup``：异步执行冒烟清场，支撑演示环境一键复位
"""

from __future__ import annotations

from celery import shared_task
from django.core.management import call_command


@shared_task
def celery_ping() -> str:
    """worker 存活探针：返回 pong 即证明消息链路通畅。"""
    return "pong"


@shared_task
def run_smoke_cleanup() -> str:
    """异步清场冒烟数据（等价 ``manage.py cleanup_smoke``）。"""
    call_command("cleanup_smoke")
    return "cleanup_smoke done"
