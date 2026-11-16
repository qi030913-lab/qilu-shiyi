"""管理控制台·数字展览治理：展览 CRUD 与展项（作品）编排。

works app 此前只有公开读、零写端点，展览的创建/编排全部由本模块补齐；
Router 级 AdminAuth，状态/日期/外键非法一律统一错误体，写操作落审计。
"""

from __future__ import annotations

from django.db.models import Max
from ninja import Router

from apps.accounts.models import User
from apps.accounts.services import record_audit
from apps.common.api_errors import ApiError, conflict, not_found, validation
from apps.common.api_security import AdminAuth
from apps.common.choices import ExhibitionStatus, UserRole
from apps.console.schemas import (
    ConsoleExhibitionItemOut,
    ConsoleExhibitionOut,
    ExhibitionCreateIn,
    ExhibitionItemIn,
    ExhibitionItemUpdateIn,
    ExhibitionUpdateIn,
)
from apps.media.models import Media
from apps.works.models import Exhibition, ExhibitionItem, Work

router = Router(tags=["管理控制台·数字展览"], auth=AdminAuth())

CURATOR_ROLES = (UserRole.TEACHER, UserRole.ADMIN)


def _client_ip(request) -> str | None:
    return request.META.get("REMOTE_ADDR")


def _get_exhibition(exhibition_id: int) -> Exhibition:
    exhibition = Exhibition.objects.filter(id=exhibition_id).first()
    if exhibition is None:
        raise not_found("展览不存在", "exhibition_not_found")
    return exhibition


def _validate_status(status: str) -> None:
    if status not in ExhibitionStatus.values:
        raise ApiError(
            422, f"展览状态仅支持 {'/'.join(ExhibitionStatus.values)}", "exhibition_status_invalid"
        )


def _validate_dates(started_at, ended_at) -> None:
    if started_at and ended_at and ended_at < started_at:
        raise validation("撤展日期不能早于开展日期", "exhibition_date_invalid")


def _resolve_cover(cover_media_id: int | None) -> Media | None:
    if cover_media_id is None:
        return None
    media = Media.objects.filter(id=cover_media_id).first()
    if media is None:
        raise ApiError(422, f"封面媒体不存在：{cover_media_id}", "media_not_found")
    return media


def _resolve_curator(curator_id: int | None) -> User | None:
    if curator_id is None:
        return None
    curator = User.objects.filter(id=curator_id).first()
    if curator is None or curator.role not in CURATOR_ROLES:
        raise ApiError(422, "策展人不存在或不是教师/管理员角色", "curator_invalid")
    return curator


def _exhibition_out(exhibition: Exhibition) -> ConsoleExhibitionOut:
    return ConsoleExhibitionOut.from_exhibition(exhibition, exhibition.items.count())


# ---------- 展览 ----------
@router.get("/console/exhibitions", response=list[ConsoleExhibitionOut],
            summary="展览列表（默认不含软删，includeDeleted 可含）")
def console_list_exhibitions(request, includeDeleted: bool = False):
    qs = Exhibition.objects.select_related("curator", "cover")
    if not includeDeleted:
        qs = qs.filter(deleted_at__isnull=True)
    return [_exhibition_out(exhibition) for exhibition in qs.order_by("-id")]


@router.post("/console/exhibitions", response=ConsoleExhibitionOut, summary="新建展览")
def console_create_exhibition(request, payload: ExhibitionCreateIn):
    title = payload.title.strip()
    if not title:
        raise validation("展览标题不能为空", "exhibition_title_required")
    _validate_status(payload.status)
    _validate_dates(payload.startedAt, payload.endedAt)

    exhibition = Exhibition.objects.create(
        title=title,
        description=(payload.description or "").strip(),
        cover=_resolve_cover(payload.coverMediaId),
        curator=_resolve_curator(payload.curatorId),
        status=payload.status,
        started_at=payload.startedAt,
        ended_at=payload.endedAt,
    )
    record_audit(request.auth, "exhibition_create", "exhibition", exhibition.id,
                 {"title": exhibition.title, "status": exhibition.status}, ip=_client_ip(request))
    return _exhibition_out(exhibition)


@router.patch("/console/exhibitions/{exhibition_id}", response=ConsoleExhibitionOut,
              summary="修改展览（标题/说明/封面/策展人/状态/档期）")
def console_update_exhibition(request, exhibition_id: int, payload: ExhibitionUpdateIn):
    exhibition = _get_exhibition(exhibition_id)
    data = payload.model_dump(exclude_unset=True)
    if not data:
        raise validation("没有需要更新的字段", "empty_update")

    changes: dict = {}
    if data.get("title") is not None:
        title = data["title"].strip()
        if not title:
            raise validation("展览标题不能为空", "exhibition_title_required")
        if title != exhibition.title:
            changes["title"] = {"from": exhibition.title, "to": title}
            exhibition.title = title
    if "description" in data and data["description"] is not None:
        description = data["description"].strip()
        if description != exhibition.description:
            changes["description"] = {"from": exhibition.description, "to": description}
            exhibition.description = description
    if "status" in data and data["status"] is not None:
        _validate_status(data["status"])
        if data["status"] != exhibition.status:
            changes["status"] = {"from": exhibition.status, "to": data["status"]}
            exhibition.status = data["status"]
    if "coverMediaId" in data:
        cover = _resolve_cover(data["coverMediaId"])
        new_cover_id = cover.id if cover else None
        if new_cover_id != exhibition.cover_id:
            changes["coverMediaId"] = {"from": exhibition.cover_id, "to": new_cover_id}
            exhibition.cover = cover
    if "curatorId" in data:
        curator = _resolve_curator(data["curatorId"])
        new_curator_id = curator.id if curator else None
        if new_curator_id != exhibition.curator_id:
            changes["curatorId"] = {"from": exhibition.curator_id, "to": new_curator_id}
            exhibition.curator = curator
    if "startedAt" in data and data["startedAt"] != exhibition.started_at:
        changes["startedAt"] = {
            "from": exhibition.started_at.isoformat() if exhibition.started_at else None,
            "to": data["startedAt"].isoformat() if data["startedAt"] else None,
        }
        exhibition.started_at = data["startedAt"]
    if "endedAt" in data and data["endedAt"] != exhibition.ended_at:
        changes["endedAt"] = {
            "from": exhibition.ended_at.isoformat() if exhibition.ended_at else None,
            "to": data["endedAt"].isoformat() if data["endedAt"] else None,
        }
        exhibition.ended_at = data["endedAt"]
    _validate_dates(exhibition.started_at, exhibition.ended_at)

    if changes:
        exhibition.save()
        record_audit(request.auth, "exhibition_update", "exhibition", exhibition.id,
                     {"changes": changes}, ip=_client_ip(request))
    return _exhibition_out(exhibition)


# ---------- 展项编排 ----------
@router.get("/console/exhibitions/{exhibition_id}/items", response=list[ConsoleExhibitionItemOut],
            summary="展览展项列表（按 sort_order）")
def console_list_exhibition_items(request, exhibition_id: int):
    exhibition = _get_exhibition(exhibition_id)
    items = exhibition.items.select_related("work").all()
    return [ConsoleExhibitionItemOut.from_item(item) for item in items]


@router.post("/console/exhibitions/{exhibition_id}/items", response=ConsoleExhibitionItemOut,
             summary="添加展项（同展览同作品唯一，默认排到队尾）")
def console_add_exhibition_item(request, exhibition_id: int, payload: ExhibitionItemIn):
    exhibition = _get_exhibition(exhibition_id)
    work = Work.objects.filter(id=payload.workId, deleted_at__isnull=True).first()
    if work is None:
        raise ApiError(422, f"作品不存在或已删除：{payload.workId}", "work_not_found")
    if ExhibitionItem.objects.filter(exhibition=exhibition, work=work).exists():
        raise conflict("该作品已在本展览中", "exhibition_item_exists")

    sort_order = payload.sortOrder
    if sort_order is None:
        sort_order = (exhibition.items.aggregate(m=Max("sort_order"))["m"] or -1) + 1
    item = ExhibitionItem.objects.create(
        exhibition=exhibition,
        work=work,
        sort_order=sort_order,
        note=(payload.note or "").strip(),
    )
    record_audit(
        request.auth, "exhibition_item_create", "exhibition", exhibition.id,
        {"itemId": item.id, "workId": work.id, "sortOrder": item.sort_order}, ip=_client_ip(request),
    )
    return ConsoleExhibitionItemOut.from_item(item)


@router.patch("/console/exhibitions/{exhibition_id}/items/{item_id}",
              response=ConsoleExhibitionItemOut, summary="调整展项排序/策展语")
def console_update_exhibition_item(request, exhibition_id: int, item_id: int,
                                   payload: ExhibitionItemUpdateIn):
    item = ExhibitionItem.objects.select_related("work").filter(
        id=item_id, exhibition_id=exhibition_id
    ).first()
    if item is None:
        raise not_found("展项不存在", "exhibition_item_not_found")
    data = payload.model_dump(exclude_unset=True)
    if not data:
        raise validation("没有需要更新的字段", "empty_update")

    changes: dict = {}
    if data.get("sortOrder") is not None and data["sortOrder"] != item.sort_order:
        changes["sortOrder"] = {"from": item.sort_order, "to": data["sortOrder"]}
        item.sort_order = data["sortOrder"]
    if "note" in data and data["note"] is not None:
        note = data["note"].strip()
        if note != item.note:
            changes["note"] = {"from": item.note, "to": note}
            item.note = note
    if changes:
        item.save()
        record_audit(
            request.auth, "exhibition_item_update", "exhibition", exhibition_id,
            {"itemId": item.id, "changes": changes}, ip=_client_ip(request),
        )
    return ConsoleExhibitionItemOut.from_item(item)


@router.delete("/console/exhibitions/{exhibition_id}/items/{item_id}", summary="移出展项")
def console_delete_exhibition_item(request, exhibition_id: int, item_id: int):
    item = ExhibitionItem.objects.filter(id=item_id, exhibition_id=exhibition_id).first()
    if item is None:
        raise not_found("展项不存在", "exhibition_item_not_found")
    work_id = item.work_id
    item.delete()
    record_audit(
        request.auth, "exhibition_item_delete", "exhibition", exhibition_id,
        {"itemId": item_id, "workId": work_id}, ip=_client_ip(request),
    )
    return {"message": "展项已移出", "code": "ok"}
