"""管理控制台 Ninja schema，camelCase 与前端契约同构。"""

from __future__ import annotations

from datetime import date

from ninja import Field, Schema

from apps.common.api_schemas import iso, media_url
from apps.common.choices import UserRole
from apps.entries.schemas import cover_url


class ConsoleSummaryOut(Schema):
    users: int
    students: int
    teachers: int
    admins: int
    entries: int
    works: int
    pendingReviews: int
    pendingClaims: int
    pendingComments: int
    auditLogs7d: int


class ConsoleUserOut(Schema):
    """控制台用户行：比前台 UserOut 多 isActive/isSynthetic/createdAt 管理字段。"""

    id: int
    username: str
    displayName: str
    role: str
    school: str | None = None
    className: str | None = None
    avatar: str | None = None
    isActive: bool
    isSynthetic: bool
    createdAt: str | None = None

    @staticmethod
    def from_user(user) -> ConsoleUserOut:
        return ConsoleUserOut(
            id=user.id,
            username=user.username,
            displayName=user.display_name or user.username,
            role=user.role,
            school=user.school or None,
            className=user.class_name or None,
            avatar=media_url(user.avatar),
            isActive=user.is_active,
            isSynthetic=user.is_synthetic,
            createdAt=iso(user.created_at),
        )


class ConsoleUserCreateIn(Schema):
    """管理员建账号：role 三档全开（本端点是 admin 账号唯一来源，自助注册只给 student/teacher）。"""

    username: str
    password: str
    displayName: str | None = None
    role: str = UserRole.STUDENT
    school: str | None = None
    className: str | None = None


class ConsoleUserUpdateIn(Schema):
    """PATCH 全字段可选；model_dump(exclude_unset=True) 区分「未传」与「显式置空」。"""

    displayName: str | None = None
    role: str | None = None
    school: str | None = None
    className: str | None = None
    isActive: bool | None = None


class AuditLogOut(Schema):
    id: int
    actorId: int | None = None
    actorName: str | None = None
    action: str
    targetType: str
    targetId: str
    detail: dict
    ip: str | None = None
    createdAt: str | None = None

    @staticmethod
    def from_log(log) -> AuditLogOut:
        return AuditLogOut(
            id=log.id,
            actorId=log.actor_id,
            actorName=(log.actor.display_name or log.actor.username) if log.actor else None,
            action=log.action,
            targetType=log.target_type,
            targetId=log.target_id,
            detail=log.detail or {},
            ip=log.ip,
            createdAt=iso(log.created_at),
        )


# ---------- C3：条目治理 ----------
class ConsoleEntryOut(Schema):
    """控制台条目行：不过滤状态，含 draft/pending/rejected 与软删标记、正文全文。"""

    id: int
    title: str
    categoryKey: str
    categoryLabel: str
    regionName: str
    adcode: int
    summary: str
    content: str
    tags: list[str]
    status: str
    cover: str | None = None
    authorName: str | None = None
    school: str | None = None
    viewCount: int
    likeCount: int
    commentCount: int
    isSynthetic: bool
    deleted: bool
    updatedAt: str
    createdAt: str

    @staticmethod
    def from_entry(entry) -> ConsoleEntryOut:
        return ConsoleEntryOut(
            id=entry.id,
            title=entry.title,
            categoryKey=entry.category.key,
            categoryLabel=entry.category.label,
            regionName=entry.region_name,
            adcode=entry.region_id,
            summary=entry.summary,
            content=entry.content,
            tags=[et.tag.name for et in entry.entry_tags.all()],
            status=entry.status,
            cover=cover_url(entry),
            authorName=entry.author_name or None,
            school=entry.school or None,
            viewCount=entry.view_count,
            likeCount=entry.like_count,
            commentCount=entry.comment_count,
            isSynthetic=entry.is_synthetic,
            deleted=entry.deleted_at is not None,
            updatedAt=iso(entry.updated_at),
            createdAt=iso(entry.created_at),
        )


class ConsoleEntryUpdateIn(Schema):
    """管理员直编：全字段可选，tags 为全量替换语义，mediaIds 为追加挂载（复用投稿挂载校验）。"""

    title: str | None = None
    summary: str | None = None
    content: str | None = None
    categoryKey: str | None = None
    tags: list[str] | None = None
    mediaIds: list[int] | None = None


class CurationReviewIn(Schema):
    content: str
    rating: int | None = Field(default=None, ge=1, le=5)
    isPublished: bool = True


class ConsoleCurationReviewOut(Schema):
    id: int
    entryId: int
    teacherId: int | None = None
    teacherName: str
    content: str
    rating: int | None = None
    isPublished: bool
    createdAt: str | None = None

    @staticmethod
    def from_review(review) -> ConsoleCurationReviewOut:
        return ConsoleCurationReviewOut(
            id=review.id,
            entryId=review.entry_id,
            teacherId=review.teacher_id,
            teacherName=review.teacher_name,
            content=review.content,
            rating=review.rating,
            isPublished=review.is_published,
            createdAt=iso(review.created_at),
        )


class ConsoleRelationOut(Schema):
    id: int
    fromEntryId: int
    fromTitle: str
    toEntryId: int
    toTitle: str
    relationType: str
    weight: int

    @staticmethod
    def from_relation(rel) -> ConsoleRelationOut:
        return ConsoleRelationOut(
            id=rel.id,
            fromEntryId=rel.from_entry_id,
            fromTitle=rel.from_entry.title,
            toEntryId=rel.to_entry_id,
            toTitle=rel.to_entry.title,
            relationType=rel.relation_type,
            weight=rel.weight,
        )


class RelationCreateIn(Schema):
    fromEntryId: int
    toEntryId: int
    relationType: str
    weight: int = Field(default=1, ge=0, le=32767)


# ---------- C3：分类词表治理 ----------
class ConsoleCategoryOut(Schema):
    key: str
    label: str
    subtitle: str
    coverImageId: int | None = None
    coverUrl: str | None = None
    parentKey: str | None = None
    sortOrder: int
    isActive: bool
    entryCount: int

    @staticmethod
    def from_category(category, entry_count: int) -> ConsoleCategoryOut:
        return ConsoleCategoryOut(
            key=category.key,
            label=category.label,
            subtitle=category.subtitle,
            coverImageId=category.cover_id,
            coverUrl=media_url(category.cover.file) if category.cover else None,
            parentKey=category.parent_id,
            sortOrder=category.sort_order,
            isActive=category.is_active,
            entryCount=entry_count,
        )


class CategoryCreateIn(Schema):
    key: str
    label: str
    subtitle: str | None = None
    parentKey: str | None = None
    sortOrder: int = 0


class CategoryUpdateIn(Schema):
    label: str | None = None
    subtitle: str | None = None
    coverImageId: int | None = None
    parentKey: str | None = None
    sortOrder: int | None = None
    isActive: bool | None = None


class ConsoleTagOut(Schema):
    id: int
    name: str
    usageCount: int

    @staticmethod
    def from_tag(tag, usage_count: int) -> ConsoleTagOut:
        return ConsoleTagOut(id=tag.id, name=tag.name, usageCount=usage_count)


class TagCreateIn(Schema):
    name: str


class TagUpdateIn(Schema):
    name: str


class ConsoleTopicOut(Schema):
    key: str
    label: str
    sortOrder: int
    isActive: bool
    entryCount: int

    @staticmethod
    def from_topic(topic, entry_count: int) -> ConsoleTopicOut:
        return ConsoleTopicOut(
            key=topic.key,
            label=topic.label,
            sortOrder=topic.sort_order,
            isActive=topic.is_active,
            entryCount=entry_count,
        )


class TopicCreateIn(Schema):
    key: str
    label: str
    sortOrder: int = 0


class TopicUpdateIn(Schema):
    label: str | None = None
    sortOrder: int | None = None
    isActive: bool | None = None


# ---------- C3：数字展览治理 ----------
class ConsoleExhibitionOut(Schema):
    id: int
    title: str
    description: str
    cover: str | None = None
    curatorId: int | None = None
    curatorName: str | None = None
    status: str
    startedAt: str | None = None
    endedAt: str | None = None
    itemCount: int
    deleted: bool
    createdAt: str | None = None

    @staticmethod
    def from_exhibition(exhibition, item_count: int) -> ConsoleExhibitionOut:
        curator = exhibition.curator
        return ConsoleExhibitionOut(
            id=exhibition.id,
            title=exhibition.title,
            description=exhibition.description,
            cover=media_url(exhibition.cover.file) if exhibition.cover else None,
            curatorId=exhibition.curator_id,
            curatorName=(curator.display_name or curator.username) if curator else None,
            status=exhibition.status,
            startedAt=exhibition.started_at.isoformat() if exhibition.started_at else None,
            endedAt=exhibition.ended_at.isoformat() if exhibition.ended_at else None,
            itemCount=item_count,
            deleted=exhibition.deleted_at is not None,
            createdAt=iso(exhibition.created_at),
        )


class ExhibitionCreateIn(Schema):
    title: str
    description: str | None = None
    coverMediaId: int | None = None
    curatorId: int | None = None
    status: str = "draft"
    startedAt: date | None = None
    endedAt: date | None = None


class ExhibitionUpdateIn(Schema):
    title: str | None = None
    description: str | None = None
    coverMediaId: int | None = None
    curatorId: int | None = None
    status: str | None = None
    startedAt: date | None = None
    endedAt: date | None = None


class ConsoleExhibitionItemOut(Schema):
    id: int
    exhibitionId: int
    workId: int
    workTitle: str
    workType: str
    authorName: str
    sortOrder: int
    note: str

    @staticmethod
    def from_item(item) -> ConsoleExhibitionItemOut:
        return ConsoleExhibitionItemOut(
            id=item.id,
            exhibitionId=item.exhibition_id,
            workId=item.work_id,
            workTitle=item.work.title,
            workType=item.work.work_type,
            authorName=item.work.author_name,
            sortOrder=item.sort_order,
            note=item.note,
        )


class ExhibitionItemIn(Schema):
    workId: int
    sortOrder: int | None = None
    note: str | None = None


class ExhibitionItemUpdateIn(Schema):
    sortOrder: int | None = None
    note: str | None = None


# ---------- 地图组件运营（城市代表图标） ----------
class ConsoleMapLandmarkOut(Schema):
    id: int
    adcode: int
    cityName: str
    name: str
    presetKey: str = ""
    imageId: int | None = None
    imageUrl: str | None = None
    showOnDesktop: bool = True
    showOnMobile: bool = True
    labelPosDesk: str = ""
    labelPosMobile: str = ""
    sortOrder: int = 0
    isActive: bool = True
    updatedAt: str | None = None

    @staticmethod
    def from_landmark(landmark) -> ConsoleMapLandmarkOut:
        return ConsoleMapLandmarkOut(
            id=landmark.id,
            adcode=landmark.region_id,
            cityName=landmark.region.name,
            name=landmark.name,
            presetKey=landmark.preset_key,
            imageId=landmark.image_id,
            imageUrl=media_url(landmark.image.file) if landmark.image else None,
            showOnDesktop=landmark.show_on_desktop,
            showOnMobile=landmark.show_on_mobile,
            labelPosDesk=landmark.label_pos_desktop,
            labelPosMobile=landmark.label_pos_mobile,
            sortOrder=landmark.sort_order,
            isActive=landmark.is_active,
            updatedAt=iso(landmark.updated_at),
        )


class MapLandmarkCreateIn(Schema):
    adcode: int
    name: str
    presetKey: str = ""
    imageId: int | None = None
    showOnDesktop: bool = True
    showOnMobile: bool = True
    labelPosDesk: str = ""
    labelPosMobile: str = ""
    sortOrder: int = 0
    isActive: bool = True


class MapLandmarkUpdateIn(Schema):
    name: str | None = None
    presetKey: str | None = None
    imageId: int | None = None
    showOnDesktop: bool | None = None
    showOnMobile: bool | None = None
    labelPosDesk: str | None = None
    labelPosMobile: str | None = None
    sortOrder: int | None = None
    isActive: bool | None = None
