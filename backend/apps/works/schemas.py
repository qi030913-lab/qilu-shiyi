"""学生作品 schema，与前端 Work 同构。"""

from __future__ import annotations

from ninja import Schema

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

    @staticmethod
    def from_work(work) -> WorkOut:
        cover_link = work.media_list.filter(is_cover=True).first()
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
        )
