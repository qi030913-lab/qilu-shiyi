"""管理控制台 C3 内容治理：条目直编/软删、策展评语、关系边、分类词表、数字展览。

与 test_api_console 同构：角色矩阵四连（匿名 401 / 学生 403 / 教师 403 / admin 200）
按资源组覆盖每个子 Router 与每种 HTTP 方法；写操作逐族断言 AuditLog 留痕。
"""

import pytest

from apps.accounts.models import AuditLog, User
from apps.common.choices import EntryStatus, ExhibitionStatus
from apps.curation.models import CurationReview
from apps.entries.models import Entry, EntryRelation
from apps.geo.models import Region
from apps.media.models import Media
from apps.taxonomy.models import Category, Tag, Topic
from apps.works.models import Exhibition, ExhibitionItem, Work

pytestmark = pytest.mark.django_db


def auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def latest_audit(action: str, target_type: str, target_id) -> AuditLog:
    return AuditLog.objects.filter(
        action=action, target_type=target_type, target_id=str(target_id)
    ).latest("id")


def make_entry(status: str = EntryStatus.PENDING, title: str = "C3治理探针条目") -> Entry:
    """种子条目只有 published/featured，非可见状态由测试自建。"""
    region = Region.objects.first()
    return Entry.objects.create(
        title=title,
        category=Category.objects.first(),
        region=region,
        region_name=region.name,
        location_lng=region.center_lng,
        location_lat=region.center_lat,
        summary="治理测试摘要",
        content="治理测试正文",
        status=status,
    )


# ---------- 条目：检索 ----------
def test_console_entries_list_role_matrix(client, student_token, teacher_token, admin_token):
    assert client.get("/console/entries").status_code == 401
    assert client.get("/console/entries", headers=auth(student_token)).status_code == 403
    assert client.get("/console/entries", headers=auth(teacher_token)).status_code == 403

    ok = client.get("/console/entries", headers=auth(admin_token))
    assert ok.status_code == 200 and set(ok.json()) == {"items", "total", "page", "pageSize"}


def test_console_entries_list_all_statuses_and_filters(client, admin_token):
    base = client.get("/console/entries?pageSize=100", headers=auth(admin_token)).json()
    # 控制台不过滤状态：种子 166 条均为 published/featured，另建 pending 验证非可见态可检索
    pending_entry = make_entry(EntryStatus.PENDING)
    assert base["total"] >= 166
    refreshed = client.get("/console/entries?pageSize=100", headers=auth(admin_token)).json()
    statuses = {item["status"] for item in refreshed["items"]}
    assert {EntryStatus.PUBLISHED, EntryStatus.FEATURED, EntryStatus.PENDING} <= statuses
    # pending 条目不得泄漏到公开列表
    assert client.get(f"/entries/{pending_entry.id}").status_code == 404
    row = refreshed["items"][0]
    assert {"id", "title", "content", "tags", "status", "deleted", "isSynthetic", "categoryLabel"} <= set(row)
    assert row["deleted"] is False

    # 状态筛选：pending 只出 pending
    pending = client.get("/console/entries?status=pending", headers=auth(admin_token)).json()
    assert pending["total"] >= 1 and all(i["status"] == "pending" for i in pending["items"])

    # 分类筛选 + 关键词全文（标题完整串必命中 icontains）
    sample = Entry.objects.filter(deleted_at__isnull=True).first()
    by_cat = client.get(
        f"/console/entries?categoryKey={sample.category_id}", headers=auth(admin_token)
    ).json()
    assert all(i["categoryKey"] == sample.category_id for i in by_cat["items"])
    by_kw = client.get(f"/console/entries?keyword={sample.title}", headers=auth(admin_token)).json()
    assert by_kw["total"] >= 1 and any(i["id"] == sample.id for i in by_kw["items"])

    # 非法状态 422
    bad = client.get("/console/entries?status=nonexistent", headers=auth(admin_token))
    assert bad.status_code == 422 and bad.json()["code"] == "unknown_status"


# ---------- 条目：直编 ----------
def test_console_update_entry_role_matrix(client, student_token, teacher_token, admin_token):
    entry = Entry.objects.filter(status=EntryStatus.PUBLISHED, deleted_at__isnull=True).first()
    payload = {"title": "矩阵探针改名"}
    assert client.patch(f"/console/entries/{entry.id}", json=payload).status_code == 401
    assert client.patch(f"/console/entries/{entry.id}", json=payload,
                        headers=auth(student_token)).status_code == 403
    assert client.patch(f"/console/entries/{entry.id}", json=payload,
                        headers=auth(teacher_token)).status_code == 403
    assert client.patch(f"/console/entries/{entry.id}", json=payload,
                        headers=auth(admin_token)).status_code == 200


def test_console_update_entry_fields_tags_and_audit(client, admin_token):
    entry = Entry.objects.filter(deleted_at__isnull=True).first()
    other_category = Category.objects.exclude(key=entry.category_id).first()
    resp = client.patch(
        f"/console/entries/{entry.id}",
        json={
            "title": f"{entry.title}·治理修订",
            "summary": "控制台直编摘要",
            "content": "控制台直编正文",
            "categoryKey": other_category.key,
            "tags": ["c3治理标签甲", "c3治理标签乙", "c3治理标签甲"],  # 重复标签去重保序
        },
        headers=auth(admin_token),
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["title"].endswith("·治理修订")
    assert body["categoryKey"] == other_category.key
    assert body["tags"] == ["c3治理标签甲", "c3治理标签乙"]

    log = latest_audit("entry_update", "entry", entry.id)
    changes = log.detail["changes"]
    assert changes["categoryKey"] == {"from": entry.category_id, "to": other_category.key}
    assert changes["tags"]["to"] == ["c3治理标签甲", "c3治理标签乙"]
    assert set(changes) >= {"title", "summary", "content", "categoryKey", "tags"}

    # 标签全量替换为空 = 清空
    cleared = client.patch(
        f"/console/entries/{entry.id}", json={"tags": []}, headers=auth(admin_token)
    ).json()
    assert cleared["tags"] == []
    assert latest_audit("entry_update", "entry", entry.id).detail["changes"]["tags"]["to"] == []

    # 未知分类 / 空载荷 / 不存在条目
    bad_cat = client.patch(
        f"/console/entries/{entry.id}", json={"categoryKey": "no-such-key"},
        headers=auth(admin_token),
    )
    assert bad_cat.status_code == 422 and bad_cat.json()["code"] == "unknown_category"
    empty = client.patch(f"/console/entries/{entry.id}", json={}, headers=auth(admin_token))
    assert empty.status_code == 422 and empty.json()["code"] == "empty_update"
    missing = client.patch("/console/entries/999999", json={"title": "x"}, headers=auth(admin_token))
    assert missing.status_code == 404 and missing.json()["code"] == "entry_not_found"


def test_console_update_entry_rejects_blank_field_and_unknown_media(client, admin_token):
    entry = Entry.objects.filter(deleted_at__isnull=True).first()
    blank = client.patch(
        f"/console/entries/{entry.id}", json={"title": "   "}, headers=auth(admin_token)
    )
    assert blank.status_code == 422 and blank.json()["code"] == "field_required"

    bad_media = client.patch(
        f"/console/entries/{entry.id}", json={"mediaIds": [999999]}, headers=auth(admin_token)
    )
    assert bad_media.status_code == 422 and bad_media.json()["code"] == "media_not_found"


# ---------- 条目：软删 / 恢复 ----------
def test_console_entry_soft_delete_restore_lifecycle(client, admin_token):
    entry = Entry.objects.filter(status=EntryStatus.PUBLISHED, deleted_at__isnull=True).first()

    deleted = client.post(f"/console/entries/{entry.id}/soft-delete", headers=auth(admin_token))
    assert deleted.status_code == 200 and deleted.json()["deleted"] is True
    # 公开列表立即不可见
    assert client.get(f"/entries/{entry.id}").status_code == 404
    # 默认治理列表也不含，includeDeleted 才捞得到
    assert client.get("/console/entries", headers=auth(admin_token)).json()["total"] == (
        Entry.objects.filter(deleted_at__isnull=True).count()
    )
    incl = client.get("/console/entries?includeDeleted=true", headers=auth(admin_token)).json()
    assert any(i["id"] == entry.id and i["deleted"] for i in incl["items"])
    latest_audit("entry_soft_delete", "entry", entry.id)

    # 重复删除 409；软删态禁止直编
    again = client.post(f"/console/entries/{entry.id}/soft-delete", headers=auth(admin_token))
    assert again.status_code == 409 and again.json()["code"] == "entry_already_deleted"
    edit_deleted = client.patch(
        f"/console/entries/{entry.id}", json={"title": "软删后编辑"}, headers=auth(admin_token)
    )
    assert edit_deleted.status_code == 409 and edit_deleted.json()["code"] == "entry_deleted"

    restored = client.post(f"/console/entries/{entry.id}/restore", headers=auth(admin_token))
    assert restored.status_code == 200 and restored.json()["deleted"] is False
    assert client.get(f"/entries/{entry.id}").status_code == 200
    latest_audit("entry_restore", "entry", entry.id)

    # 未删除条目恢复 409；不存在条目 404
    redundant = client.post(f"/console/entries/{entry.id}/restore", headers=auth(admin_token))
    assert redundant.status_code == 409 and redundant.json()["code"] == "entry_not_deleted"
    assert client.post("/console/entries/999999/restore",
                       headers=auth(admin_token)).status_code == 404


# ---------- 策展评语 ----------
def test_console_curation_review_role_matrix(client, student_token, teacher_token, admin_token):
    entry = Entry.objects.filter(status=EntryStatus.PUBLISHED, deleted_at__isnull=True).first()
    payload = {"content": "矩阵探针评语", "rating": 5}
    assert client.post(f"/console/entries/{entry.id}/reviews", json=payload).status_code == 401
    assert client.post(f"/console/entries/{entry.id}/reviews", json=payload,
                       headers=auth(student_token)).status_code == 403
    assert client.post(f"/console/entries/{entry.id}/reviews", json=payload,
                       headers=auth(teacher_token)).status_code == 403
    assert client.post(f"/console/entries/{entry.id}/reviews", json=payload,
                       headers=auth(admin_token)).status_code == 200


def test_console_curation_review_upsert_and_public_visibility(client, admin_token):
    # 避开种子已写评语的 8 个条目，否则公开端点会被他人评语干扰可见性判断
    entry = (
        Entry.objects.filter(status=EntryStatus.PUBLISHED, deleted_at__isnull=True)
        .filter(curation_reviews__isnull=True)
        .first()
    )
    admin = User.objects.get(username="demo_admin")

    ok = client.post(
        f"/console/entries/{entry.id}/reviews",
        json={"content": "C3 策展评语，源流清晰。", "rating": 5, "isPublished": True},
        headers=auth(admin_token),
    )
    assert ok.status_code == 200 and ok.json()["teacherName"] == "平台管理员"
    review_id = ok.json()["id"]
    latest_audit("curation_review_write", "review", review_id)
    # 公开评语端点可见
    public = client.get(f"/entries/{entry.id}/review")
    assert public.status_code == 200 and "C3 策展评语" in public.json()["content"]

    # 同一管理员再写 = update_or_create，不新增行
    client.post(
        f"/console/entries/{entry.id}/reviews",
        json={"content": "C3 策展评语修订版", "isPublished": False},
        headers=auth(admin_token),
    )
    assert CurationReview.objects.filter(entry=entry, teacher=admin).count() == 1
    # 下架后公开端点 404
    assert client.get(f"/entries/{entry.id}/review").status_code == 404

    # 空白评语 422；越界评分被 Schema 拒绝 422
    blank = client.post(
        f"/console/entries/{entry.id}/reviews", json={"content": "  "}, headers=auth(admin_token)
    )
    assert blank.status_code == 422 and blank.json()["code"] == "review_content_required"
    bad_rating = client.post(
        f"/console/entries/{entry.id}/reviews", json={"content": "评分越界", "rating": 6},
        headers=auth(admin_token),
    )
    assert bad_rating.status_code == 422


# ---------- 关系边 ----------
def test_console_relations_role_matrix(client, student_token, teacher_token, admin_token):
    entries = list(Entry.objects.filter(deleted_at__isnull=True).order_by("id")[:2])
    payload = {"fromEntryId": entries[0].id, "toEntryId": entries[1].id, "relationType": "origin"}
    assert client.get("/console/relations").status_code == 401
    assert client.get("/console/relations", headers=auth(student_token)).status_code == 403
    assert client.get("/console/relations", headers=auth(teacher_token)).status_code == 403
    assert client.get("/console/relations", headers=auth(admin_token)).status_code == 200
    assert client.post("/console/relations", json=payload,
                       headers=auth(student_token)).status_code == 403
    assert client.post("/console/relations", json=payload,
                       headers=auth(admin_token)).status_code == 200


def test_console_relation_guards_seed_owned_and_delete(client, admin_token):
    entries = list(Entry.objects.filter(deleted_at__isnull=True).order_by("id")[:3])
    # 人工边 happy path
    ok = client.post(
        "/console/relations",
        json={"fromEntryId": entries[0].id, "toEntryId": entries[1].id,
              "relationType": "continuation", "weight": 3},
        headers=auth(admin_token),
    )
    assert ok.status_code == 200 and ok.json()["weight"] == 3
    rel_id = ok.json()["id"]
    listed = client.get(f"/console/relations?entryId={entries[0].id}",
                        headers=auth(admin_token)).json()
    assert any(r["id"] == rel_id for r in listed)
    latest_audit("relation_create", "entry", entries[0].id)

    # 重复三元组 409；自环 422；非法类型 422；未知端点 422
    dup = client.post(
        "/console/relations",
        json={"fromEntryId": entries[0].id, "toEntryId": entries[1].id,
              "relationType": "continuation"},
        headers=auth(admin_token),
    )
    assert dup.status_code == 409 and dup.json()["code"] == "relation_exists"
    self_loop = client.post(
        "/console/relations",
        json={"fromEntryId": entries[0].id, "toEntryId": entries[0].id, "relationType": "origin"},
        headers=auth(admin_token),
    )
    assert self_loop.status_code == 422 and self_loop.json()["code"] == "relation_self_loop"
    bad_type = client.post(
        "/console/relations",
        json={"fromEntryId": entries[0].id, "toEntryId": entries[1].id, "relationType": "related"},
        headers=auth(admin_token),
    )
    assert bad_type.status_code == 422 and bad_type.json()["code"] == "relation_type_not_allowed"
    missing = client.post(
        "/console/relations",
        json={"fromEntryId": 999999, "toEntryId": entries[1].id, "relationType": "origin"},
        headers=auth(admin_token),
    )
    assert missing.status_code == 422 and missing.json()["code"] == "from_entry_not_found"

    # 规则边禁止控制台删除；人工边可删并留痕
    seed_edge = EntryRelation.objects.create(
        from_entry=entries[0], to_entry=entries[2], relation_type="related"
    )
    blocked = client.delete(f"/console/relations/{seed_edge.id}", headers=auth(admin_token))
    assert blocked.status_code == 409 and blocked.json()["code"] == "relation_seed_owned"
    deleted = client.delete(f"/console/relations/{rel_id}", headers=auth(admin_token))
    assert deleted.status_code == 200
    latest_audit("relation_delete", "entry", entries[0].id)
    assert client.delete("/console/relations/999999",
                         headers=auth(admin_token)).status_code == 404


# ---------- 分类词表：角色矩阵 ----------
def test_console_taxonomy_role_matrix(client, student_token, teacher_token, admin_token):
    assert client.get("/console/categories").status_code == 401
    assert client.get("/console/categories", headers=auth(student_token)).status_code == 403
    assert client.get("/console/categories", headers=auth(teacher_token)).status_code == 403
    assert client.get("/console/categories", headers=auth(admin_token)).status_code == 200

    payload = {"key": "c3_matrix_cat", "label": "矩阵探针分类"}
    assert client.post("/console/categories", json=payload,
                       headers=auth(student_token)).status_code == 403
    assert client.post("/console/categories", json=payload,
                       headers=auth(teacher_token)).status_code == 403
    assert client.post("/console/categories", json=payload,
                       headers=auth(admin_token)).status_code == 200

    patch = client.patch(
        "/console/categories/c3_matrix_cat", json={"isActive": False}, headers=auth(admin_token)
    )
    assert patch.status_code == 200
    assert Category.objects.get(key="c3_matrix_cat").is_active is False


# ---------- 分类 ----------
def test_console_category_lifecycle_and_public_visibility(client, admin_token):
    parent = Category.objects.first()
    created = client.post(
        "/console/categories",
        json={"key": "c3_craft", "label": "C3手工技艺", "subtitle": "副标",
              "parentKey": parent.key, "sortOrder": 99},
        headers=auth(admin_token),
    )
    assert created.status_code == 200
    body = created.json()
    assert body["entryCount"] == 0 and body["parentKey"] == parent.key and body["sortOrder"] == 99
    latest_audit("category_create", "category", "c3_craft")

    # 键/名冲突
    dup_key = client.post(
        "/console/categories", json={"key": "c3_craft", "label": "另一个名"},
        headers=auth(admin_token),
    )
    assert dup_key.status_code == 409 and dup_key.json()["code"] == "category_key_exists"
    dup_label = client.post(
        "/console/categories", json={"key": "c3_other", "label": "C3手工技艺"},
        headers=auth(admin_token),
    )
    assert dup_label.status_code == 409 and dup_label.json()["code"] == "category_label_exists"

    # 停用后公开 /categories 不可见，恢复后回归
    client.patch("/console/categories/c3_craft", json={"isActive": False},
                 headers=auth(admin_token))
    public_keys = {c["key"] for c in client.get("/categories").json()}
    assert "c3_craft" not in public_keys
    client.patch("/console/categories/c3_craft", json={"isActive": True},
                 headers=auth(admin_token))
    assert "c3_craft" in {c["key"] for c in client.get("/categories").json()}
    log = latest_audit("category_update", "category", "c3_craft")
    assert log.detail["changes"]["isActive"] == {"from": False, "to": True}

    # 自挂父级 422；未知父级 422；不存在分类 404；空载荷 422
    self_parent = client.patch(
        "/console/categories/c3_craft", json={"parentKey": "c3_craft"},
        headers=auth(admin_token),
    )
    assert self_parent.status_code == 422 and self_parent.json()["code"] == "category_parent_self"
    bad_parent = client.patch(
        "/console/categories/c3_craft", json={"parentKey": "no-such"},
        headers=auth(admin_token),
    )
    assert bad_parent.status_code == 422 and bad_parent.json()["code"] == "unknown_parent_category"
    assert client.patch("/console/categories/no-such", json={"label": "x"},
                        headers=auth(admin_token)).status_code == 404
    assert client.patch("/console/categories/c3_craft", json={},
                        headers=auth(admin_token)).status_code == 422


# ---------- 标签 ----------
def test_console_tag_create_rename_duplicates(client, admin_token):
    seeded = client.get("/console/tags", headers=auth(admin_token)).json()
    assert len(seeded) >= 1 and {"id", "name", "usageCount"} <= set(seeded[0])

    created = client.post("/console/tags", json={"name": "c3_new_tag"},
                          headers=auth(admin_token))
    assert created.status_code == 200 and created.json()["usageCount"] == 0
    tag_id = created.json()["id"]
    latest_audit("tag_create", "tag", tag_id)

    dup = client.post("/console/tags", json={"name": "c3_new_tag"}, headers=auth(admin_token))
    assert dup.status_code == 409 and dup.json()["code"] == "tag_exists"
    blank = client.post("/console/tags", json={"name": "  "}, headers=auth(admin_token))
    assert blank.status_code == 422 and blank.json()["code"] == "tag_name_required"

    existing_name = Tag.objects.exclude(id=tag_id).first().name
    into_used = client.patch(f"/console/tags/{tag_id}", json={"name": existing_name},
                             headers=auth(admin_token))
    assert into_used.status_code == 409 and into_used.json()["code"] == "tag_exists"
    renamed = client.patch(f"/console/tags/{tag_id}", json={"name": "c3_renamed_tag"},
                           headers=auth(admin_token))
    assert renamed.status_code == 200 and renamed.json()["name"] == "c3_renamed_tag"
    latest_audit("tag_update", "tag", tag_id)
    assert client.patch("/console/tags/999999", json={"name": "x"},
                        headers=auth(admin_token)).status_code == 404


# ---------- 专题 ----------
def test_console_topic_lifecycle(client, admin_token):
    seeded = client.get("/console/topics", headers=auth(admin_token)).json()
    assert len(seeded) >= 3 and {"key", "label", "isActive", "sortOrder", "entryCount"} <= set(seeded[0])

    created = client.post(
        "/console/topics", json={"key": "c3_topic", "label": "C3新专题", "sortOrder": 50},
        headers=auth(admin_token),
    )
    assert created.status_code == 200 and created.json()["sortOrder"] == 50
    latest_audit("topic_create", "topic", "c3_topic")

    dup = client.post("/console/topics", json={"key": "c3_topic", "label": "重复"},
                      headers=auth(admin_token))
    assert dup.status_code == 409 and dup.json()["code"] == "topic_key_exists"

    patched = client.patch(
        "/console/topics/c3_topic",
        json={"label": "C3专题改名", "isActive": False, "sortOrder": 51},
        headers=auth(admin_token),
    )
    assert patched.status_code == 200
    body = patched.json()
    assert body["label"] == "C3专题改名" and body["isActive"] is False and body["sortOrder"] == 51
    log = latest_audit("topic_update", "topic", "c3_topic")
    assert log.detail["changes"]["isActive"] == {"from": True, "to": False}
    assert Topic.objects.get(key="c3_topic").is_active is False


# ---------- 数字展览：角色矩阵 ----------
def test_console_exhibitions_role_matrix(client, student_token, teacher_token, admin_token):
    assert client.get("/console/exhibitions").status_code == 401
    assert client.get("/console/exhibitions", headers=auth(student_token)).status_code == 403
    assert client.get("/console/exhibitions", headers=auth(teacher_token)).status_code == 403
    assert client.get("/console/exhibitions", headers=auth(admin_token)).status_code == 200

    payload = {"title": "矩阵探针展"}
    assert client.post("/console/exhibitions", json=payload,
                       headers=auth(student_token)).status_code == 403
    assert client.post("/console/exhibitions", json=payload,
                       headers=auth(teacher_token)).status_code == 403
    assert client.post("/console/exhibitions", json=payload,
                       headers=auth(admin_token)).status_code == 200


# ---------- 数字展览：CRUD + 校验 ----------
def test_console_exhibition_crud_and_validation(client, admin_token):
    # 种子世界两个示范展览
    seeded = client.get("/console/exhibitions", headers=auth(admin_token)).json()
    assert len(seeded) == 2 and seeded[0]["itemCount"] >= 1

    teacher = User.objects.get(username="demo_teacher_1")
    created = client.post(
        "/console/exhibitions",
        json={"title": "C3治理展", "description": "由控制台创建", "curatorId": teacher.id,
              "status": "draft", "startedAt": "2026-11-01", "endedAt": "2026-12-01"},
        headers=auth(admin_token),
    )
    assert created.status_code == 200
    body = created.json()
    exhibition_id = body["id"]
    assert body["curatorName"] == teacher.display_name and body["itemCount"] == 0
    latest_audit("exhibition_create", "exhibition", exhibition_id)

    # 标题空白 / 非法状态 / 档期倒置 / 非法策展人 / 不存在封面
    assert client.post("/console/exhibitions", json={"title": "  "},
                       headers=auth(admin_token)).status_code == 422
    bad_status = client.post(
        "/console/exhibitions", json={"title": "坏状态展", "status": "gone"},
        headers=auth(admin_token),
    )
    assert bad_status.status_code == 422 and bad_status.json()["code"] == "exhibition_status_invalid"
    bad_dates = client.post(
        "/console/exhibitions",
        json={"title": "档期倒置展", "startedAt": "2026-12-01", "endedAt": "2026-11-01"},
        headers=auth(admin_token),
    )
    assert bad_dates.status_code == 422 and bad_dates.json()["code"] == "exhibition_date_invalid"
    bad_curator = client.post(
        "/console/exhibitions", json={"title": "坏策展人展", "curatorId": 999999},
        headers=auth(admin_token),
    )
    assert bad_curator.status_code == 422 and bad_curator.json()["code"] == "curator_invalid"
    bad_cover = client.post(
        "/console/exhibitions", json={"title": "坏封面展", "coverMediaId": 999999},
        headers=auth(admin_token),
    )
    assert bad_cover.status_code == 422 and bad_cover.json()["code"] == "media_not_found"

    # PATCH 状态流转 + 审计
    patched = client.patch(
        f"/console/exhibitions/{exhibition_id}",
        json={"status": ExhibitionStatus.PUBLISHED, "description": "改期改说明"},
        headers=auth(admin_token),
    )
    assert patched.status_code == 200 and patched.json()["status"] == "published"
    log = latest_audit("exhibition_update", "exhibition", exhibition_id)
    assert log.detail["changes"]["status"] == {"from": "draft", "to": "published"}
    assert client.patch(f"/console/exhibitions/{exhibition_id}", json={},
                        headers=auth(admin_token)).status_code == 422
    assert client.patch("/console/exhibitions/999999", json={"title": "x"},
                        headers=auth(admin_token)).status_code == 404


# ---------- 数字展览：展项编排 ----------
def test_console_exhibition_items_orchestration(client, admin_token):
    exhibition = Exhibition.objects.filter(title__startswith="【演示】").first()
    work = Work.objects.filter(deleted_at__isnull=True).first()

    added = client.post(
        f"/console/exhibitions/{exhibition.id}/items",
        json={"workId": work.id, "note": "C3新增展项"},
        headers=auth(admin_token),
    )
    # 作品可能已在种子展项里：换一个未入展作品保证 happy path
    if added.status_code == 409:
        in_show = ExhibitionItem.objects.filter(exhibition=exhibition).values_list("work_id", flat=True)
        work = Work.objects.filter(deleted_at__isnull=True).exclude(id__in=in_show).first()
        added = client.post(
            f"/console/exhibitions/{exhibition.id}/items",
            json={"workId": work.id, "note": "C3新增展项"},
            headers=auth(admin_token),
        )
    assert added.status_code == 200
    item = added.json()
    assert item["workTitle"] == work.title and item["note"] == "C3新增展项"
    latest_audit("exhibition_item_create", "exhibition", exhibition.id)

    items = client.get(f"/console/exhibitions/{exhibition.id}/items",
                       headers=auth(admin_token)).json()
    assert any(i["id"] == item["id"] for i in items)

    # 重复入展 409；未知作品 422
    dup = client.post(
        f"/console/exhibitions/{exhibition.id}/items", json={"workId": work.id},
        headers=auth(admin_token),
    )
    assert dup.status_code == 409 and dup.json()["code"] == "exhibition_item_exists"
    bad_work = client.post(
        f"/console/exhibitions/{exhibition.id}/items", json={"workId": 999999},
        headers=auth(admin_token),
    )
    assert bad_work.status_code == 422 and bad_work.json()["code"] == "work_not_found"

    # 排序/策展语调整
    reordered = client.patch(
        f"/console/exhibitions/{exhibition.id}/items/{item['id']}",
        json={"sortOrder": 99, "note": "调整策展语"},
        headers=auth(admin_token),
    )
    assert reordered.status_code == 200 and reordered.json()["sortOrder"] == 99
    latest_audit("exhibition_item_update", "exhibition", exhibition.id)

    # 移出 + 404
    removed = client.delete(
        f"/console/exhibitions/{exhibition.id}/items/{item['id']}", headers=auth(admin_token)
    )
    assert removed.status_code == 200
    latest_audit("exhibition_item_delete", "exhibition", exhibition.id)
    assert client.delete(
        f"/console/exhibitions/{exhibition.id}/items/{item['id']}", headers=auth(admin_token)
    ).status_code == 404


# ---------- 分类首页入口封面（home-cats 运营） ----------
def test_console_category_cover_update_and_public_payload(client, admin_token):
    media = Media.objects.first()
    assert media is not None  # 种子条目封面已建 Media
    headers = auth(admin_token)
    key = "festival"

    # 非法媒体外键 → 422 media_not_found
    bad = client.patch(f"/console/categories/{key}", json={"coverImageId": 999999}, headers=headers)
    assert bad.status_code == 422 and bad.json()["code"] == "media_not_found"

    # 设置封面 + 描述：控制台出参带 coverUrl，审计记 from/to，公开 /categories 同步透出
    resp = client.patch(
        f"/console/categories/{key}",
        json={"coverImageId": media.id, "subtitle": "运营探针描述"},
        headers=headers,
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["coverImageId"] == media.id and body["coverUrl"]
    log = latest_audit("category_update", "category", key)
    assert log.detail["changes"]["coverImageId"] == {"from": None, "to": media.id}
    assert log.detail["changes"]["subtitle"] == {"from": "庙会·年俗·人生礼仪", "to": "运营探针描述"}
    public = {c["key"]: c for c in client.get("/categories").json()}
    assert public[key]["coverUrl"] == body["coverUrl"]
    assert public[key]["subtitle"] == "运营探针描述"

    # 显式清空封面：回落到前端内置分类图（coverUrl=None），公开集同步清空
    cleared = client.patch(f"/console/categories/{key}", json={"coverImageId": None}, headers=headers)
    assert cleared.json()["coverImageId"] is None and cleared.json()["coverUrl"] is None
    assert {c["key"]: c for c in client.get("/categories").json()}[key]["coverUrl"] is None
