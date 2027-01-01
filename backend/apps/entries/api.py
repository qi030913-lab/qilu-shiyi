"""条目域接口：检索/详情/互动/投稿/认领。

- 关键词走 MySQL ngram FULLTEXT（boolean mode），特殊布尔字符先清洗；
- 可见性：公开端点只出 published/featured 且未软删；
- 点赞/收藏为切换式（再点取消），计数器以关联表实时重算，杜绝漂移；
- 投稿落 pending 并同步建 ReviewTask，教师审核在阶段 6 工作台闭环。
"""

from __future__ import annotations

import math
import re

from django.db import transaction
from django.db.models import F
from ninja import Router

from apps.accounts.models import ClassStudent, User
from apps.common.api_errors import ApiError, conflict, forbidden, not_found
from apps.common.api_schemas import PageResult, iso, media_url, paginate
from apps.common.api_security import BearerAuth
from apps.common.choices import VISIBLE_ENTRY_STATUSES as VISIBLE_STATUSES
from apps.common.choices import (
    ClaimStatus,
    CommentStatus,
    CommentType,
    EntryStatus,
    GeoPrecision,
    ReviewTargetType,
    ReviewTaskStatus,
)
from apps.curation.models import CurationReview
from apps.entries.models import Claim, ClaimParticipant, Entry, EntryRelation, EntryTag
from apps.entries.schemas import (
    CitationOut,
    ClaimCreateIn,
    ClaimOut,
    CommentCreateIn,
    CommentOut,
    CurationReviewOut,
    EntryCreateIn,
    EntryCreateOut,
    EntryDetailOut,
    EntryMediaOut,
    EntryMutationOut,
    EntrySummaryOut,
    EntryUpdateIn,
    ToggleOut,
)
from apps.entries.services import claim_out as _claim_out
from apps.geo.models import Region
from apps.interaction.models import Comment, Favorite, Like
from apps.media.models import EntryMedia, Media
from apps.reviews.models import ReviewTask
from apps.taxonomy.models import Category, Tag

router = Router(tags=["文化条目"])

# boolean mode 的保留字符，ngram 检索前统一清洗，避免语法错误
BOOLEAN_CHARS_RE = re.compile(r"[+\-><()~*\"@]+")
CITATION_BASE = "https://www.qilusyi.cn/item"
# 单条投稿最多挂载的图片数（与前端投稿页上传位数量一致）
MAX_SUBMISSION_MEDIA = 6
# 每人同时进行的认领上限（待处理 + 已通过），与认领页文案一致
MAX_ACTIVE_CLAIMS = 3


# ---------- 内部辅助 ----------
def _visible_queryset():
    return (
        Entry.objects.filter(status__in=VISIBLE_STATUSES, deleted_at__isnull=True)
        .select_related("category", "region")
        .prefetch_related("entry_tags__tag", "media_list__media")
    )


def _get_visible_entry(entry_id: int) -> Entry:
    entry = (
        Entry.objects.filter(id=entry_id, deleted_at__isnull=True)
        .select_related("category", "region")
        .prefetch_related("entry_tags__tag", "media_list__media", "media_list")
        .first()
    )
    if entry is None or entry.status not in VISIBLE_STATUSES:
        raise not_found("条目不存在", "entry_not_found")
    return entry


def _ngram(qs, keyword: str):
    safe = BOOLEAN_CHARS_RE.sub(" ", keyword).strip()
    if not safe:
        return qs
    return qs.extra(
        where=["MATCH(entries.title, entries.summary, entries.content) AGAINST (%s IN BOOLEAN MODE)"],
        params=[safe],
    )


# 子午圈/赤道方向每度的保守米数（取全局最小弧长并留 0.2% 余量），
# 保证外接矩形恒为圆域超集：粗筛只可能多放、绝不可能漏点
_METERS_PER_DEG_LAT = 110_320.0
_METERS_PER_DEG_LNG = 111_100.0
_ENVELOPE_MARGIN = 1.002


def _envelope_wkt(lng: float, lat: float, radius: int) -> str:
    """半径（米）外接矩形 WKT（SRID 4326，轴序 long-lat）。

    MySQL 8.4 的 ST_Distance_Sphere 谓词无法使用 SPATIAL 索引（只作过滤），
    而 MBRContains 可走空间索引；先用矩形粗筛把索引纳入优化器候选，
    再由 ST_Distance_Sphere 做精确圆域过滤，两阶段结果集与纯圆域完全一致。
    """
    d_lat = radius / _METERS_PER_DEG_LAT * _ENVELOPE_MARGIN
    d_lng = (
        radius / (_METERS_PER_DEG_LNG * max(math.cos(math.radians(lat)), 1e-6)) * _ENVELOPE_MARGIN
    )
    lng_w, lng_e = max(-180.0, lng - d_lng), min(180.0, lng + d_lng)
    lat_s, lat_n = max(-89.9, lat - d_lat), min(89.9, lat + d_lat)
    return (
        f"POLYGON(({lng_w:.6f} {lat_s:.6f},{lng_e:.6f} {lat_s:.6f},"
        f"{lng_e:.6f} {lat_n:.6f},{lng_w:.6f} {lat_n:.6f},{lng_w:.6f} {lat_s:.6f}))"
    )


def _detail_out(entry: Entry) -> dict:
    base = EntrySummaryOut.from_entry(entry).dict()
    media_list = [
        EntryMediaOut(
            id=link.id,
            type=link.media.media_type,
            url=media_url(link.media.file),
            caption=link.caption,
            isLowQuality=link.media.is_low_quality,
        )
        for link in entry.media_list.all()
    ]
    base.update(
        {
            "content": entry.content,
            "sourceDoc": entry.source_doc or None,
            "className": entry.class_name or None,
            "mediaList": media_list,
            "relatedIds": _related_ids(entry),
            "hasReview": CurationReview.objects.filter(
                entry=entry, is_published=True
            ).exists(),
        }
    )
    return EntryDetailOut(**base)


def _related_ids(entry: Entry, limit: int = 4) -> list[int]:
    relation_ids = list(
        EntryRelation.objects.filter(from_entry=entry)
        .order_by("-weight", "id")
        .values_list("to_entry_id", flat=True)[:limit]
    )
    if relation_ids:
        return relation_ids
    # 关系表一期未灌数据：同分类热门条目兜底，保证详情页相关推荐不空
    return list(
        Entry.objects.filter(category=entry.category, status__in=VISIBLE_STATUSES, deleted_at__isnull=True)
        .exclude(id=entry.id)
        .order_by("-view_count")
        .values_list("id", flat=True)[:limit]
    )


# ---------- 检索与详情 ----------
@router.get("/entries", response=PageResult[EntrySummaryOut], summary="条目分页检索（ngram 全文）")
def list_entries(
    request,
    page: int = 1,
    pageSize: int = 9,
    keyword: str | None = None,
    categoryKey: str | None = None,
    adcode: int | None = None,
    regionName: str | None = None,
    tag: str | None = None,
    topicKey: str | None = None,
    status: str | None = None,
    order: str = "latest",
):
    qs = _visible_queryset()
    if keyword:
        qs = _ngram(qs, keyword)
    if categoryKey:
        qs = qs.filter(category_id=categoryKey)
    if adcode is not None:
        # 市级码（xx00）按 [adcode, adcode+100)  numeric 范围收拢下辖区县
        if adcode % 100 == 0:
            qs = qs.filter(region_id__gte=adcode, region_id__lt=adcode + 100)
        else:
            qs = qs.filter(region_id=adcode)
    if regionName:
        # 乡镇/村粒度：行政区表只到区县，乡镇/村按条目的原始地名描述模糊匹配
        name = regionName.strip()
        if name:
            qs = qs.filter(region_name__icontains=name)
    if tag:
        qs = qs.filter(entry_tags__tag__name=tag).distinct()
    # C5 修链：首页专题 chip 改传 topicKey（原先误传中文 label 作 tag，筛选必空）
    if topicKey:
        qs = qs.filter(entry_topics__topic_id=topicKey).distinct()
    if status == EntryStatus.FEATURED:
        qs = qs.filter(status=EntryStatus.FEATURED)
    elif status == "continuation":
        # 开放续写口径：所有公开可见条目。精选只是策展荣誉标记，不关闭续写，
        # 资格与 create_claim 的 _get_visible_entry 保持同一可见集合
        pass
    else:
        # 默认与 status=published 同义：published + featured
        qs = qs.filter(status__in=VISIBLE_STATUSES)
    qs = qs.order_by("-view_count" if order == "hot" else "-updated_at")
    return paginate(qs, page, pageSize, EntrySummaryOut.from_entry)


@router.get(
    "/entries/nearby",
    response=list[EntrySummaryOut],
    summary="附近条目（MBR 信封粗筛走 SPATIAL 索引 + ST_Distance_Sphere 精筛）",
)
def nearby_entries(request, lng: float, lat: float, radius: int = 50000, limit: int = 20):
    # 边界守卫：非法坐标/超大半径会致 math 域错误或全表扫，统一 422 拒绝
    if not (-180 <= lng <= 180 and -90 <= lat <= 90):
        raise ApiError(422, "经纬度超出合法范围", "invalid_coordinates")
    if not (1 <= radius <= 200000):
        raise ApiError(422, "半径需在 1~200000 米之间", "invalid_radius")
    if not (1 <= limit <= 100):
        raise ApiError(422, "limit 需在 1~100 之间", "invalid_limit")
    # 轴序约定见 geo 迁移 0002：查询点必须显式 axis-order=long-lat，否则 MySQL 8.4 报 3732
    point = "ST_GeomFromText(%s, 4326, 'axis-order=long-lat')"
    wkt = f"POINT({lng} {lat})"
    box = "ST_GeomFromText(%s, 4326, 'axis-order=long-lat')"
    box_wkt = _envelope_wkt(lng, lat, radius)
    qs = (
        _visible_queryset()
        .exclude(geo_precision=GeoPrecision.TOWN)  # 乡镇吸附点不进 nearby 推荐
        .extra(
            where=[
                # 矩形粗筛：MBR 谓词让 idx_entry_location_point 进入优化器候选
                f"MBRContains({box}, location_point)",
                # 精确圆域：信封为圆域超集，二次过滤后结果集与纯球面距离完全一致
                f"ST_Distance_Sphere(location_point, {point}) < %s",
            ],
            params=[box_wkt, wkt, radius],
            select={"distance": f"ST_Distance_Sphere(location_point, {point})"},
            select_params=[wkt],
        )
        .order_by("distance")[:limit]
    )
    return [EntrySummaryOut.from_entry(e) for e in qs]


@router.get("/entries/{entry_id}", response=EntryDetailOut, summary="条目详情（浏览数 +1）")
def entry_detail(request, entry_id: int):
    entry = _get_visible_entry(entry_id)
    Entry.objects.filter(id=entry.id).update(view_count=F("view_count") + 1)
    entry.view_count += 1
    return _detail_out(entry)


@router.get("/entries/{entry_id}/related", response=list[EntrySummaryOut], summary="相关条目")
def related_entries(request, entry_id: int):
    entry = _get_visible_entry(entry_id)
    ids = _related_ids(entry)
    # _related_ids 的顺序即推荐权重序（关系边 -weight,id；兜底为同分类热度序）。
    # filter(id__in=ids) 会退回 queryset 默认排序丢掉权重，故按 ids 回排，
    # 同时剔除期间转为不可见的目标，保证不泄露隐藏条目。
    visible = {e.id: e for e in _visible_queryset().filter(id__in=ids)}
    return [EntrySummaryOut.from_entry(visible[i]) for i in ids if i in visible]


@router.get("/entries/{entry_id}/citation", response=CitationOut, summary="GB/T 7714 与 APA 引用")
def entry_citation(request, entry_id: int, style: str = "gb"):
    entry = _get_visible_entry(entry_id)
    date = entry.updated_at.date().isoformat()
    if style.lower() == "apa":
        author = entry.author_name or "Qilu Shiyi Studio"
        text = f"{author}. ({date}). {entry.title} [Online]. 齐鲁拾遗. Retrieved from {CITATION_BASE}/{entry.id}"
    else:
        author = entry.author_name or "齐鲁拾遗研学社"
        text = f"{author}. {entry.title}[EB/OL]. 齐鲁拾遗, {date}. {CITATION_BASE}/{entry.id}"
    return {"style": style.lower(), "citation": text}


# ---------- 评论 ----------
@router.get("/entries/{entry_id}/comments", response=list[CommentOut], summary="可见评论")
def entry_comments(request, entry_id: int):
    _get_visible_entry(entry_id)
    comments = (
        Comment.objects.filter(entry_id=entry_id, status=CommentStatus.VISIBLE)
        .select_related("user")
        .order_by("-created_at")
    )
    return [_comment_out(c) for c in comments]


@router.post("/entries/{entry_id}/comments", response=CommentOut, auth=BearerAuth(), summary="发表评论/续写")
def post_comment(request, entry_id: int, payload: CommentCreateIn):
    entry = _get_visible_entry(entry_id)
    if payload.type not in (CommentType.COMMENT, CommentType.CONTINUATION):
        raise ApiError(422, "评论类型仅支持 comment/continuation", "invalid_comment_type")
    content = payload.content.strip()
    if not content:
        raise ApiError(422, "评论内容不能为空", "comment_required")
    user: User = request.auth
    with transaction.atomic():
        comment = Comment.objects.create(
            entry=entry,
            user=user,
            author_name=user.display_name or user.username,
            type=payload.type,
            content=content,
            status=CommentStatus.VISIBLE,
        )
        entry.comment_count = entry.comments.filter(status=CommentStatus.VISIBLE).count()
        entry.save(update_fields=["comment_count", "updated_at"])
    return _comment_out(comment)


@router.delete("/entries/{entry_id}/comments/{comment_id}", auth=BearerAuth(), summary="删除本人评论（教师/管理员可治理任意评论）")
def delete_comment(request, entry_id: int, comment_id: int):
    entry = _get_visible_entry(entry_id)
    comment = Comment.objects.filter(id=comment_id, entry_id=entry_id).first()
    if comment is None:
        raise not_found("评论不存在", "comment_not_found")
    user: User = request.auth
    if comment.user_id != user.id and user.role not in ("teacher", "admin"):
        raise forbidden("只能删除本人评论", "forbidden")
    with transaction.atomic():
        comment.delete()
        entry.comment_count = entry.comments.filter(status=CommentStatus.VISIBLE).count()
        entry.save(update_fields=["comment_count", "updated_at"])
    return {"id": comment_id, "deleted": True}


def _comment_out(comment: Comment) -> dict:
    user = comment.user
    return {
        "id": comment.id,
        "entryId": comment.entry_id,
        "author": comment.author_name or (user.display_name if user else "匿名用户"),
        "role": (user.school or user.class_name) if user else "校外参与者",
        "date": comment.created_at.date().isoformat(),
        "content": comment.content,
        "likes": comment.like_count,
        "type": comment.type,
        "userId": comment.user_id,
    }


# ---------- 点赞 / 收藏（切换式） ----------
@router.post("/entries/{entry_id}/like", response=ToggleOut, auth=BearerAuth(), summary="点赞/取消点赞")
def toggle_like(request, entry_id: int):
    return _toggle_marker(request.auth, entry_id, Like)


@router.post("/entries/{entry_id}/favorite", response=ToggleOut, auth=BearerAuth(), summary="收藏/取消收藏")
def toggle_favorite(request, entry_id: int):
    return _toggle_marker(request.auth, entry_id, Favorite)


def _toggle_marker(user: User, entry_id: int, model) -> dict:
    entry = _get_visible_entry(entry_id)
    # get_or_create 内部兜底唯一约束竞态：并发双击不再撞 IntegrityError 500
    with transaction.atomic():
        _, created = model.objects.get_or_create(user=user, entry=entry)
        if created:
            active = True
        else:
            model.objects.filter(user=user, entry=entry).delete()
            active = False
        if model is Like:
            entry.like_count = entry.likes.count()
            entry.save(update_fields=["like_count", "updated_at"])
            count = entry.like_count
        else:
            entry.favorite_count = entry.favorites.count()
            entry.save(update_fields=["favorite_count", "updated_at"])
            count = entry.favorite_count
    return {"active": active, "count": count}


# ---------- 策展评语 ----------
@router.get("/entries/{entry_id}/review", response=CurationReviewOut, summary="教师策展评语")
def entry_review(request, entry_id: int):
    _get_visible_entry(entry_id)
    review = (
        CurationReview.objects.filter(entry_id=entry_id, is_published=True)
        .select_related("teacher")
        .order_by("-created_at")
        .first()
    )
    if review is None:
        raise not_found("该条目暂无策展评语", "review_not_found")
    teacher = review.teacher
    return {
        "id": review.id,
        "teacherName": review.teacher_name or (teacher.display_name if teacher else "指导教师"),
        "school": teacher.school if teacher and teacher.school else "齐鲁文化职业学院",
        "date": review.created_at.date().isoformat(),
        "content": review.content,
    }


# ---------- 学生投稿 ----------
def _attach_entry_media(entry: Entry, user: User, media_ids: list[int]) -> None:
    """把投稿前已上传的媒体按序挂到新条目；首张非低清图自动作封面。

    零静默丢失：未知 id、非本人素材、超量全部显式 4xx，不悄悄丢弃。
    """
    if not media_ids:
        return
    # 去重保序，防止同一 id 重复传入撑出重复挂载
    media_ids = list(dict.fromkeys(media_ids))
    if len(media_ids) > MAX_SUBMISSION_MEDIA:
        raise ApiError(
            422,
            f"单条投稿最多挂载 {MAX_SUBMISSION_MEDIA} 张图片",
            "too_many_media",
        )

    media_map = {m.id: m for m in Media.objects.filter(id__in=media_ids)}
    missing = [mid for mid in media_ids if mid not in media_map]
    if missing:
        raise ApiError(422, f"媒体素材不存在：{missing}", "media_not_found")

    # 学生只能挂自己上传的图；教师/管理员可代挂任意素材（如协助补图）
    if user.role not in ("teacher", "admin"):
        foreign = [
            mid for mid in media_ids if media_map[mid].uploader_id not in (user.id, None)
        ]
        if foreign:
            raise forbidden("只能挂载本人上传的图片素材", "media_not_owned")

    # 低清图禁作封面：全部低清时该条目宁可不挂封面，也不违反口径
    cover_id = next((mid for mid in media_ids if not media_map[mid].is_low_quality), None)
    for order, mid in enumerate(media_ids):
        EntryMedia.objects.get_or_create(
            entry=entry,
            media=media_map[mid],
            defaults={
                "sort_order": order,
                "is_cover": mid == cover_id,
                "caption": "",
            },
        )


@router.post("/entries", response=EntryCreateOut, auth=BearerAuth(), summary="学生/教师投稿（落 pending 待审）")
def create_entry(request, payload: EntryCreateIn):
    category = Category.objects.filter(key=payload.categoryKey, is_active=True).first()
    if category is None:
        raise ApiError(422, f"未知分类：{payload.categoryKey}", "unknown_category")
    region = Region.objects.filter(adcode=payload.adcode).first()
    if region is None:
        raise ApiError(422, f"未知行政区代码：{payload.adcode}", "unknown_region")
    user: User = request.auth
    if user.role not in ("student", "teacher", "admin"):
        raise forbidden("当前角色不能投稿", "forbidden_role")
    # 发布门槛：学生须先凭邀请码入班（与作品投稿同口径）
    if user.role == "student" and not ClassStudent.objects.filter(student=user).exists():
        raise ApiError(422, "请先加入班级后再发布作品（在学生工作台凭邀请码入班）", "class_required")

    # 条目 / 标签 / 媒体 / 审核任务同一事务：媒体挂载校验失败时不留孤儿待审条目
    with transaction.atomic():
        entry = Entry.objects.create(
            title=payload.title.strip(),
            category=category,
            region=region,
            region_name=payload.regionName,
            location_lng=region.center_lng,
            location_lat=region.center_lat,
            geo_precision="city",
            summary=payload.summary.strip(),
            content=payload.content.strip(),
            status=EntryStatus.PENDING,
            author=user,
            author_name=user.display_name or user.username,
            school=user.school,
            class_name=user.class_name,
            source_doc=payload.sourceDoc or "前端投稿",
            source_course="",
        )
        for name in payload.tags[:10]:
            name = name.strip()
            if not name:
                continue
            tag, _ = Tag.objects.get_or_create(name=name)
            EntryTag.objects.get_or_create(entry=entry, tag=tag)

        _attach_entry_media(entry, user, payload.mediaIds)

        ReviewTask.objects.create(
            target_type=ReviewTargetType.ENTRY,
            target_id=entry.id,
            submitted_by=user,
            reason=payload.reason or "",
        )
    return {"id": entry.id, "status": entry.status, "createdAt": iso(entry.created_at)}


EDITABLE_ENTRY_STATUSES = (EntryStatus.DRAFT, EntryStatus.PENDING, EntryStatus.REJECTED)


def _owned_editable_entry(request, entry_id: int) -> Entry:
    entry = Entry.objects.filter(id=entry_id, deleted_at__isnull=True).first()
    if entry is None:
        raise not_found("条目不存在或已删除", "entry_not_found")
    user: User = request.auth
    # 自助编辑/撤回仅限本人投稿；教师/管理员治理走控制台 /console/entries
    if entry.author_id != user.id:
        raise forbidden("只能操作本人投稿的条目", "forbidden")
    return entry


@router.patch("/entries/{entry_id}", response=EntryMutationOut, auth=BearerAuth(), summary="编辑本人草稿/待审/驳回条目（草稿与驳回编辑后重新送审）")
def update_entry(request, entry_id: int, payload: EntryUpdateIn):
    entry = _owned_editable_entry(request, entry_id)
    if entry.status not in EDITABLE_ENTRY_STATUSES:
        raise conflict("已发布条目不可自助编辑，请联系管理员治理", "entry_not_editable")
    user: User = request.auth
    with transaction.atomic():
        if payload.title is not None:
            entry.title = payload.title.strip()
        if payload.summary is not None:
            entry.summary = payload.summary.strip()
        if payload.content is not None:
            entry.content = payload.content.strip()
        if payload.regionName is not None:
            entry.region_name = payload.regionName
        if payload.categoryKey is not None:
            category = Category.objects.filter(key=payload.categoryKey, is_active=True).first()
            if category is None:
                raise ApiError(422, f"未知分类：{payload.categoryKey}", "unknown_category")
            entry.category = category
        if payload.adcode is not None:
            region = Region.objects.filter(adcode=payload.adcode).first()
            if region is None:
                raise ApiError(422, f"未知行政区代码：{payload.adcode}", "unknown_region")
            entry.region = region
            entry.location_lng = region.center_lng
            entry.location_lat = region.center_lat
        if payload.tags is not None:
            entry.entry_tags.all().delete()
            for name in payload.tags[:10]:
                name = name.strip()
                if not name:
                    continue
                tag, _ = Tag.objects.get_or_create(name=name)
                EntryTag.objects.get_or_create(entry=entry, tag=tag)
        if payload.mediaIds is not None:
            entry.media_list.all().delete()
            _attach_entry_media(entry, user, payload.mediaIds)
        resubmit = entry.status in (EntryStatus.DRAFT, EntryStatus.REJECTED)
        if resubmit:
            entry.status = EntryStatus.PENDING
        entry.save()
        if resubmit:
            ReviewTask.objects.create(
                target_type=ReviewTargetType.ENTRY,
                target_id=entry.id,
                submitted_by=user,
                reason=payload.reason or "",
            )
    return EntryMutationOut(id=entry.id, status=entry.status)


@router.post("/entries/{entry_id}/withdraw", response=EntryMutationOut, auth=BearerAuth(), summary="撤回本人待审条目（转草稿，撤销待审单）")
def withdraw_entry(request, entry_id: int):
    entry = _owned_editable_entry(request, entry_id)
    if entry.status != EntryStatus.PENDING:
        raise conflict("仅待审核条目可撤回", "entry_not_pending")
    with transaction.atomic():
        entry.status = EntryStatus.DRAFT
        entry.save(update_fields=["status", "updated_at"])
        ReviewTask.objects.filter(
            target_type=ReviewTargetType.ENTRY, target_id=entry.id, status=ReviewTaskStatus.PENDING
        ).delete()
    return EntryMutationOut(id=entry.id, status=entry.status)


# ---------- 续写认领 ----------
@router.get("/claims", response=list[ClaimOut], auth=BearerAuth(), summary="认领列表（教师看全部，学生看自己）")
def list_claims(request):
    user: User = request.auth
    qs = Claim.objects.select_related("entry", "claimant").order_by("-created_at")
    if user.role == "student":
        qs = qs.filter(claimant=user)
    return [_claim_out(c) for c in qs]


@router.post("/entries/{entry_id}/claims", response=ClaimOut, auth=BearerAuth(), summary="学生认领开放续写条目")
def create_claim(request, entry_id: int, payload: ClaimCreateIn):
    entry = _get_visible_entry(entry_id)
    user: User = request.auth
    if user.role != "student":
        raise forbidden("仅学生身份可认领续写", "forbidden_role")
    active_count = Claim.objects.filter(
        claimant=user, status__in=(ClaimStatus.PENDING, ClaimStatus.APPROVED)
    ).count()
    if active_count >= MAX_ACTIVE_CLAIMS:
        raise conflict(f"每人最多同时认领 {MAX_ACTIVE_CLAIMS} 条，请先完成已有认领", "claim_limit_reached")
    duplicate = Claim.objects.filter(
        entry=entry, claimant=user, status__in=(ClaimStatus.PENDING, ClaimStatus.APPROVED)
    ).exists()
    if duplicate:
        raise conflict("你已认领该条目，请勿重复申请", "claim_duplicate")

    claim = Claim.objects.create(
        entry=entry,
        claimant=user,
        claimant_name=user.display_name or user.username,
        reason=payload.reason.strip(),
        status=ClaimStatus.PENDING,
    )
    ClaimParticipant.objects.create(claim=claim, user=user, role="leader")
    return _claim_out(claim)



# 供 stats/works 等模块复用的可见条目计数
def visible_entry_count() -> int:
    return Entry.objects.filter(status__in=VISIBLE_STATUSES, deleted_at__isnull=True).count()
