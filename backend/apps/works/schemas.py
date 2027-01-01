"""学生作品 schema，与前端 Work 同构。"""

from __future__ import annotations

from ninja import Field, Schema

from apps.common.api_schemas import iso, media_url


class WorkOut(Schema):
    id: int
    title: str
    workType: str
    authorName: str
    school: str
    cover: str | None = None
    summary: str
    likeCount: int
    createdAt: str
    featured: bool
    status: str = "published"
    entryId: int | None = None
    # 挂接条目的收录状态：approved=待收录（不进条目库），published/featured=已收录上线
    entryStatus: str | None = None

    @staticmethod
    def from_work(work) -> WorkOut:
        cover_link = next((link for link in work.media_list.all() if link.is_cover), None)
        return WorkOut(
            id=work.id,
            title=work.title,
            workType=work.work_type,
            authorName=work.author_name,
            school=work.school,
            cover=media_url(cover_link.media.file) if cover_link else None,
            summary=work.summary,
            likeCount=work.like_count,
            createdAt=iso(work.created_at),
            featured=work.featured,
            status=work.status,
            entryId=work.entry_id,
            entryStatus=work.entry.status if work.entry_id else None,
        )


class WorkDetailOut(WorkOut):
    """作品详情：列表字段 + 正文/课程来源/图集/浏览数。"""

    content: str = ""
    sourceCourse: str = ""
    className: str = ""
    viewCount: int = 0
    media: list[str] = []
    entryTitle: str | None = None

    @staticmethod
    def from_work(work) -> WorkDetailOut:
        base = WorkOut.from_work(work)
        media_links = list(work.media_list.all().order_by("sort_order", "id"))
        # 收录横幅仅对已上线条目展示：approved（待收录）条目尚不可公开访问
        entry_visible = bool(
            work.entry_id and work.entry.status in ("published", "featured"),
        )
        return WorkDetailOut(
            **base.model_dump(),
            content=work.content,
            sourceCourse=work.source_course,
            className=work.class_name,
            viewCount=work.view_count,
            media=[media_url(link.media.file) for link in media_links],
            entryTitle=work.entry.title if entry_visible else None,
        )


class WorkCreateIn(Schema):
    title: str = Field(..., min_length=2, max_length=200)
    workType: str
    summary: str = Field(default="", max_length=500)
    content: str = Field(default="", max_length=20000)
    sourceCourse: str = Field(default="", max_length=128)
    mediaIds: list[int] = []


class WorkCreateOut(Schema):
    id: int
    status: str
    createdAt: str
