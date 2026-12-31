"""媒体域接口：登录用户图片上传（投稿素材链路的第一跳）。

安全口径：
- 必须登录（BearerAuth）；扩展名白名单 + Pillow 解码双校验，伪装后缀过不去；
- 仅收 JPEG/PNG/WEBP/GIF（services.UPLOADABLE_FORMATS），BMP/TIFF 等 Pillow
  能解但不在白名单的格式一律拒绝；
- 大小守门 MEDIA_UPLOAD_MAX_BYTES，先看上传对象元数据再读字节，双重防超；
- 入库统一走 apps.media.services，sha256 内容去重、低清标记口径与导入器一致。
"""

from __future__ import annotations

from pathlib import Path

from django.conf import settings
from ninja import File, Router
from ninja.files import UploadedFile
from PIL import Image

from apps.common.api_errors import ApiError
from apps.common.api_security import BearerAuth
from apps.media.schemas import MediaUploadOut
from apps.media.services import UPLOADABLE_FORMATS, get_or_create_image_media, validate_image_blob

router = Router(tags=["媒体素材"])

# 与前端 accept 属性一致的扩展名白名单（后缀仅初筛，真校验靠 Pillow）
ALLOWED_UPLOAD_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}


@router.post(
    "/media/uploads",
    response=MediaUploadOut,
    auth=BearerAuth(),
    summary="投稿图片上传（multipart，登录可用，sha256 去重）",
)
def upload_media(request, file: UploadedFile = File(...)):
    # 第一道大小守门：不落盘读字节就能拒绝超大上传
    if file.size is not None and file.size > settings.MEDIA_UPLOAD_MAX_BYTES:
        raise ApiError(
            413,
            f"图片大小超出上限 {settings.MEDIA_UPLOAD_MAX_BYTES // (1024 * 1024)}MB",
            "file_too_large",
        )

    suffix = Path(file.name or "").suffix.lower()
    if suffix not in ALLOWED_UPLOAD_EXTS:
        raise ApiError(
            422,
            "仅支持 JPEG / PNG / WEBP / GIF 格式图片",
            "unsupported_media_type",
        )

    blob = file.read()
    if len(blob) > settings.MEDIA_UPLOAD_MAX_BYTES:
        raise ApiError(413, "图片大小超出平台上限", "file_too_large")

    try:
        meta = validate_image_blob(blob, file.name)
    except (Image.UnidentifiedImageError, Image.DecompressionBombError, OSError, ValueError) as exc:
        raise ApiError(422, "文件不是有效的图片或已损坏，请重新选择", "invalid_image") from exc

    if meta["pil_format"] not in UPLOADABLE_FORMATS:
        raise ApiError(422, "仅支持 JPEG / PNG / WEBP / GIF 格式图片", "unsupported_media_type")

    media, _created = get_or_create_image_media(blob, file.name, uploader=request.auth)
    return MediaUploadOut.from_media(media)
