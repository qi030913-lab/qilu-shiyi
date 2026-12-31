"""条目域 Ninja schema，字段名与 frontend/src/types 同构。"""

from __future__ import annotations

from ninja import Field, Schema

from apps.common.api_schemas import iso, media_url


def cover_url(entry) -> str | None:
    """EntryMedia 默认按 -is_cover 排序，取首张封面；无可用图返回 None。

    遍历 .all() 命中 prefetch 缓存（.filter() 会绕过缓存逐条再查，造成列表 N+1）。
    """
    for link in entry.media_list.all():
        if link.is_cover:
            return media_url(link.media.file)
    return None


class EntryMediaOut(Schema):
    id: int
    type: str
    url: str | None = None
    caption: str = ""
    isLowQuality: bool = False


class EntrySummaryOut(Schema):
    id: int
    title: str
    categoryKey: str
    categoryLabel: str
    regionName: str
    adcode: int
    cover: str | None = None
    summary: str
    tags: list[str]
    status: str
    viewCount: int
    likeCount: int
    favoriteCount: int
    updatedAt: str
    location: list[float]
    geoPrecision: str
    authorName: str | None = None
    school: str | None = None

    @staticmethod
    def from_entry(entry) -> EntrySummaryOut:
        return EntrySummaryOut(
            id=entry.id,
            title=entry.title,
            categoryKey=entry.category.key,
            categoryLabel=entry.category.label,
            regionName=entry.region_name,
            adcode=entry.region_id,
            cover=cover_url(entry),
            summary=entry.summary,
            tags=[et.tag.name for et in entry.entry_tags.all()],
            status=entry.status,
            viewCount=entry.view_count,
            likeCount=entry.like_count,
            favoriteCount=entry.favorite_count,
            updatedAt=iso(entry.updated_at),
            location=[float(entry.location_lng), float(entry.location_lat)],
            geoPrecision=entry.geo_precision,
            authorName=entry.author_name or None,
            school=entry.school or None,
        )


class EntryDetailOut(EntrySummaryOut):
    content: str
    sourceDoc: str | None = None
    className: str | None = None
    mediaList: list[EntryMediaOut]
    relatedIds: list[int]
    # 是否存在已发布教师策展评语：前端据此决定是否请求 /review，
    # 避免无评语条目必然触发 404 并在浏览器控制台留下网络错误
    hasReview: bool = False


class EntryCreateIn(Schema):
    title: str = Field(..., max_length=200)
    categoryKey: str
    adcode: int
    regionName: str = Field(..., max_length=200)
    summary: str = Field(..., max_length=500)
    content: str
    tags: list[str] = []
    sourceDoc: str | None = Field(default=None, max_length=255)
    reason: str | None = None
    # 先经 POST /media/uploads 拿到的媒体 id，按数组顺序挂载，首张非低清图作封面
    mediaIds: list[int] = []


class EntryCreateOut(Schema):
    id: int
    status: str
    createdAt: str


class EntryUpdateIn(Schema):
    title: str | None = Field(default=None, min_length=4, max_length=200)
    categoryKey: str | None = None
    adcode: int | None = None
    regionName: str | None = Field(default=None, max_length=200)
    summary: str | None = Field(default=None, min_length=10, max_length=500)
    content: str | None = Field(default=None, min_length=20)
    tags: list[str] | None = None
    mediaIds: list[int] | None = None
    reason: str | None = None


class EntryMutationOut(Schema):
    id: int
    status: str


class CommentOut(Schema):
    id: int
    entryId: int
    author: str
    role: str
    date: str
    content: str
    likes: int
    type: str = "comment"
    userId: int | None = None


class CommentCreateIn(Schema):
    content: str = Field(..., min_length=1, max_length=2000)
    type: str = "comment"


class CurationReviewOut(Schema):
    id: int
    teacherName: str
    school: str
    date: str
    content: str


class CitationOut(Schema):
    style: str
    citation: str


class ToggleOut(Schema):
    active: bool
    count: int


class ClaimOut(Schema):
    id: int
    entryId: int
    entryTitle: str
    claimantName: str
    reason: str
    status: str
    createdAt: str


class ClaimCreateIn(Schema):
    reason: str = Field(..., min_length=10, max_length=500)
