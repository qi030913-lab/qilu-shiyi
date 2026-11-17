"""站点运营 Ninja schema，camelCase 与前端契约同构。

控制台出参带全量管理字段；公开出参只暴露前台渲染所需子集，
草稿态/停用态行不会经公开 schema 泄漏（过滤在 services 层完成）。
"""

from __future__ import annotations

from datetime import datetime

from ninja import Field, Schema

from apps.common.api_schemas import iso, media_url


# ---------- 公告 ----------
class AnnouncementOut(Schema):
    id: int
    title: str
    content: str
    status: str
    isPinned: bool
    publishAt: str | None = None
    expireAt: str | None = None
    authorId: int | None = None
    authorName: str | None = None
    createdAt: str | None = None
    updatedAt: str | None = None

    @staticmethod
    def from_announcement(announcement) -> AnnouncementOut:
        author = announcement.author
        return AnnouncementOut(
            id=announcement.id,
            title=announcement.title,
            content=announcement.content,
            status=announcement.status,
            isPinned=announcement.is_pinned,
            publishAt=iso(announcement.publish_at),
            expireAt=iso(announcement.expire_at),
            authorId=announcement.author_id,
            authorName=(author.display_name or author.username) if author else None,
            createdAt=iso(announcement.created_at),
            updatedAt=iso(announcement.updated_at),
        )


class AnnouncementCreateIn(Schema):
    title: str
    content: str
    status: str = "draft"
    isPinned: bool = False
    publishAt: datetime | None = None
    expireAt: datetime | None = None


class AnnouncementUpdateIn(Schema):
    """PATCH 全字段可选；显式传 null 用于清空 publishAt/expireAt。"""

    title: str | None = None
    content: str | None = None
    status: str | None = None
    isPinned: bool | None = None
    publishAt: datetime | None = None
    expireAt: datetime | None = None


class PublicAnnouncementOut(Schema):
    id: int
    title: str
    content: str
    isPinned: bool
    publishAt: str | None = None
    createdAt: str | None = None

    @staticmethod
    def from_announcement(announcement) -> PublicAnnouncementOut:
        return PublicAnnouncementOut(
            id=announcement.id,
            title=announcement.title,
            content=announcement.content,
            isPinned=announcement.is_pinned,
            publishAt=iso(announcement.publish_at),
            createdAt=iso(announcement.created_at),
        )


# ---------- Banner ----------
class BannerOut(Schema):
    id: int
    title: str
    imageId: int | None = None
    imageUrl: str | None = None
    linkUrl: str
    position: str
    sortOrder: int
    isActive: bool
    createdAt: str | None = None
    updatedAt: str | None = None

    @staticmethod
    def from_banner(banner) -> BannerOut:
        return BannerOut(
            id=banner.id,
            title=banner.title,
            imageId=banner.image_id,
            imageUrl=media_url(banner.image.file) if banner.image else None,
            linkUrl=banner.link_url,
            position=banner.position,
            sortOrder=banner.sort_order,
            isActive=banner.is_active,
            createdAt=iso(banner.created_at),
            updatedAt=iso(banner.updated_at),
        )


class BannerCreateIn(Schema):
    title: str
    imageId: int | None = None
    linkUrl: str | None = None
    position: str = "home_hero"
    sortOrder: int = Field(default=0, ge=0)
    isActive: bool = True


class BannerUpdateIn(Schema):
    title: str | None = None
    imageId: int | None = None
    linkUrl: str | None = None
    position: str | None = None
    sortOrder: int | None = Field(default=None, ge=0)
    isActive: bool | None = None


class PublicBannerOut(Schema):
    id: int
    title: str
    imageUrl: str | None = None
    linkUrl: str
    sortOrder: int

    @staticmethod
    def from_banner(banner) -> PublicBannerOut:
        return PublicBannerOut(
            id=banner.id,
            title=banner.title,
            imageUrl=media_url(banner.image.file) if banner.image else None,
            linkUrl=banner.link_url,
            sortOrder=banner.sort_order,
        )


# ---------- AI 运营内容 ----------
class AiContentSettingOut(Schema):
    key: str
    payload: list
    updatedByName: str | None = None
    updatedAt: str | None = None

    @staticmethod
    def from_setting(setting) -> AiContentSettingOut:
        user = setting.updated_by
        return AiContentSettingOut(
            key=setting.key,
            payload=setting.payload,
            updatedByName=(user.display_name or user.username) if user else None,
            updatedAt=iso(setting.updated_at),
        )


class AiContentUpdateIn(Schema):
    payload: list


# ---------- C5 站点装修树 ----------
class SiteLayoutConsoleOut(Schema):
    """控制台出参：双树 + 版本令牌 + 两侧修改人/时间元数据。"""

    draft: dict
    published: dict
    version: int
    draftUpdatedAt: str | None = None
    draftUpdatedByName: str | None = None
    publishedAt: str | None = None
    publishedByName: str | None = None

    @staticmethod
    def from_layout(layout) -> SiteLayoutConsoleOut:
        drafter = layout.draft_updated_by
        publisher = layout.published_by
        return SiteLayoutConsoleOut(
            draft=layout.draft,
            published=layout.published,
            version=layout.version,
            draftUpdatedAt=iso(layout.draft_updated_at),
            draftUpdatedByName=(drafter.display_name or drafter.username) if drafter else None,
            publishedAt=iso(layout.published_at),
            publishedByName=(publisher.display_name or publisher.username) if publisher else None,
        )


class SiteLayoutDraftIn(Schema):
    """整树回写：前端先 GET 再编辑，服务端做白名单校验与缺键深合并。"""

    tree: dict


class SiteLayoutPublishIn(Schema):
    """发布带版本令牌：与当前 version 不符即 409 layout_version_conflict。"""

    expectedVersion: int
