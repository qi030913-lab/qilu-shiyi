"""媒体入库共享服务：Pillow 校验 + sha256 内容去重。

三条写入链路共用同一套口径，避免规则漂移：
- docx 导入器（apps.common.importers.runner）
- 条目封面种子命令（seed_entry_covers）
- 投稿图片上传 API（entries.api）

宽 < LOW_QUALITY_WIDTH 标 is_low_quality 且禁作 hero/封面；
同一字节内容（sha256 命中）全库只存一份 Media，落盘路径由
Media.upload_to 按哈希分目录取名。
"""

from __future__ import annotations

import hashlib
import io
from pathlib import Path

from django.core.files.base import ContentFile
from PIL import Image

from apps.common.choices import MediaType
from apps.media.models import Media

# 低清阈值：宽 <400 标记并禁作封面（导入器与上传链路共同遵守）
LOW_QUALITY_WIDTH = 400
# 上传像素上限（防解压炸弹）：40MP 远超正常田野照片，超出直接拒绝
MAX_UPLOAD_PIXELS = 40_000_000
PIL_FORMAT_EXT = {"JPEG": "jpg", "PNG": "png", "WEBP": "webp", "GIF": "gif"}

# 投稿上传允许的图片格式（Pillow 格式名）
UPLOADABLE_FORMATS = {"JPEG", "PNG", "WEBP", "GIF"}


def validate_image_blob(blob: bytes, original_name: str) -> dict:
    """Pillow 校验图片字节，返回媒体元数据；无扩展名按 PIL 嗅探补齐。"""
    had_no_ext = "." not in Path(original_name).name
    suffix = Path(original_name).suffix.lower().lstrip(".")
    with Image.open(io.BytesIO(blob)) as image:
        image.load()
        width, height = image.size
        pil_format = (image.format or "").upper()
    if width * height > MAX_UPLOAD_PIXELS:
        raise ValueError("图片像素超出平台上限")
    if not suffix:
        suffix = PIL_FORMAT_EXT.get(pil_format, "bin")
    return {
        "width": width,
        "height": height,
        "ext": suffix,
        "had_no_ext": had_no_ext,
        "is_low_quality": width < LOW_QUALITY_WIDTH,
        "mime": Image.MIME.get(pil_format, "application/octet-stream"),
        "pil_format": pil_format,
    }


def get_or_create_image_media(
    blob: bytes,
    original_name: str,
    *,
    uploader=None,
    allow_low_quality: bool = True,
) -> tuple[Media, bool]:
    """按 sha256 去重入库图片，返回 (Media, 是否新建)。

    校验失败（非图片/损坏文件）由 Pillow 抛异常，调用方决定转成什么错误体。
    allow_low_quality=False 时低清图直接抛 ValueError，供封面等场景拒绝。
    """
    sha = hashlib.sha256(blob).hexdigest()
    existing = Media.objects.filter(sha256=sha).first()
    if existing is not None:
        return existing, False

    meta = validate_image_blob(blob, original_name)
    if meta["is_low_quality"] and not allow_low_quality:
        raise ValueError(f"图片宽度 {meta['width']}px 低于封面最低要求 {LOW_QUALITY_WIDTH}px")

    media = Media(
        sha256=sha,
        media_type=MediaType.IMAGE,
        original_name=original_name,
        mime=meta["mime"],
        size_bytes=len(blob),
        width=meta["width"],
        height=meta["height"],
        is_low_quality=meta["is_low_quality"],
        had_no_extension=meta["had_no_ext"],
        uploader=uploader,
    )
    media.file.save(f"{sha}.{meta['ext']}", ContentFile(blob), save=False)
    media.save()
    return media, True
