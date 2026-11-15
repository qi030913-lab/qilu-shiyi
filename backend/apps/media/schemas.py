"""媒体域 Ninja schema，字段名与 frontend/src/types 同构。"""

from __future__ import annotations

from ninja import Schema

from apps.common.api_schemas import media_url


class MediaUploadOut(Schema):
    id: int
    type: str
    url: str | None = None
    originalName: str
    mime: str
    sizeBytes: int
    width: int | None = None
    height: int | None = None
    isLowQuality: bool = False

    @staticmethod
    def from_media(media) -> MediaUploadOut:
        return MediaUploadOut(
            id=media.id,
            type=media.media_type,
            url=media_url(media.file),
            originalName=media.original_name,
            mime=media.mime,
            sizeBytes=media.size_bytes,
            width=media.width,
            height=media.height,
            isLowQuality=media.is_low_quality,
        )
