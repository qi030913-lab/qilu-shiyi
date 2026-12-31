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
