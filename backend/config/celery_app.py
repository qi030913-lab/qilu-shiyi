"""Celery 应用：生产栈 worker 服务的入口模块（config.celery_app）。

broker / result backend 复用 settings.REDIS_URL（CELERY_ 前缀映射），
任务由 autodiscover 自动收集各 app 下的 tasks.py，一期任务见
apps/common/tasks.py。
"""

import os

from celery import Celery

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.prod")

app = Celery("qilu_shiyi")
app.config_from_object("django.conf:settings", namespace="CELERY")
app.autodiscover_tasks()
app.conf.timezone = "Asia/Shanghai"
app.conf.task_track_started = True


@app.task(bind=True, ignore_result=True)
def debug_task(self) -> None:  # pragma: no cover - Celery 官方标配自检任务
    print(f"Request: {self.request!r}")
