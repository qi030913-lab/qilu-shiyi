"""文件存储抽象层。

MVP 阶段使用 Django 本地文件系统（STORAGE_BACKEND=local），
上传文件落在 MEDIA_ROOT，由 dev runserver / prod Nginx 托管。
公网部署期切 STORAGE_BACKEND=minio 时，在此补 S3Boto3/MinIO 实现，
业务层只通过 get_storage() 取用，不感知底层差异。
"""

from __future__ import annotations

from django.conf import settings
from django.core.files.storage import FileSystemStorage, Storage


def get_storage() -> Storage:
    """返回当前生效的存储后端。"""
    backend = getattr(settings, "STORAGE_BACKEND", "local")
    if backend == "local":
        return FileSystemStorage(location=settings.MEDIA_ROOT, base_url=settings.MEDIA_URL)
    if backend == "minio":  # 阶段 7 部署期实现
        raise NotImplementedError("MinIO 存储将在公网部署阶段实现")
    raise ValueError(f"未知存储后端: {backend}")
