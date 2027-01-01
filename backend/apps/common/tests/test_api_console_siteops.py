"""管理控制台 C4 站点运营：公告行表、AI 运营内容、公开消费端点与 /news 合并。

与 governance 测试同构：角色矩阵四连（匿名 401 / 学生 403 / 教师 403 / admin 200），
写操作逐族断言 AuditLog。django_db 用例整体包在回滚事务里，行数据无需手工清场；
但 services 的 60s 进程缓存跨用例存活，必须逐用例失效，避免命中上一条用例
已回滚的模型实例。
"""

from datetime import timedelta

import pytest
from django.core.management import call_command
from django.utils import timezone

from apps.accounts.models import AuditLog
from apps.common.choices import AiContentKey
from apps.siteops import services
from apps.siteops.models import AiContentSetting, Announcement

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def reset_siteops_cache():
    services.invalidate_public_cache()
    yield
    services.invalidate_public_cache()


def auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def latest_audit(action: str, target_type: str, target_id) -> AuditLog:
    return AuditLog.objects.filter(
        action=action, target_type=target_type, target_id=str(target_id)
    ).latest("id")


# ---------- 角色矩阵 ----------
def test_announcements_console_role_matrix(client, student_token, teacher_token, admin_token):
    assert client.get("/console/announcements").status_code == 401
    assert client.get("/console/announcements", headers=auth(student_token)).status_code == 403
    assert client.get("/console/announcements", headers=auth(teacher_token)).status_code == 403
    ok = client.get("/console/announcements", headers=auth(admin_token))
    assert ok.status_code == 200 and set(ok.json()) == {"items", "total", "page", "pageSize"}


def test_ai_content_console_role_matrix(client, student_token, teacher_token, admin_token):
    url = f"/console/ai-content/{AiContentKey.CAPABILITIES}"
    assert client.get(url).status_code == 401
    assert client.get(url, headers=auth(student_token)).status_code == 403
    assert client.get(url, headers=auth(teacher_token)).status_code == 403
    assert client.get(url, headers=auth(admin_token)).status_code == 200


# ---------- 公告全生命周期 ----------
def test_announcement_crud_publish_and_audit(client, admin_token):
    headers = auth(admin_token)
    # 新建：默认草稿、作者落当前 admin
    created = client.post("/console/announcements", json={
        "title": "C4探针公告-新建", "content": "正文内容",
    }, headers=headers)
    assert created.status_code == 200
    ann_id = created.json()["id"]
    assert created.json()["status"] == "draft" and created.json()["authorName"]
    latest_audit("announcement_create", "announcement", ann_id)

    # 入参校验：空标题/非法状态/时间倒置
    assert client.post("/console/announcements", json={"title": " ", "content": "x"},
                       headers=headers).json()["code"] == "announcement_title_required"
    bad_status = client.post("/console/announcements",
                             json={"title": "t", "content": "c", "status": "archived"}, headers=headers)
    assert bad_status.json()["code"] == "announcement_status_invalid"
    inversion = client.post("/console/announcements", json={
        "title": "t", "content": "c",
        "publishAt": (timezone.now() + timedelta(days=2)).isoformat(),
        "expireAt": (timezone.now() + timedelta(days=1)).isoformat(),
    }, headers=headers)
    assert inversion.json()["code"] == "announcement_date_invalid"

    # 关键词检索命中
    assert client.get("/console/announcements?keyword=C4探针公告",
                      headers=headers).json()["total"] == 1

    # PATCH：标题 + 置顶 + 清空生效时间
    patched = client.patch(f"/console/announcements/{ann_id}", json={
        "title": "C4探针公告-改名", "isPinned": True, "publishAt": None,
    }, headers=headers)
    assert patched.status_code == 200
    assert patched.json()["title"] == "C4探针公告-改名" and patched.json()["isPinned"] is True
    assert patched.json()["publishAt"] is None
    latest_audit("announcement_update", "announcement", ann_id)
    assert client.patch(f"/console/announcements/{ann_id}", json={},
                        headers=headers).json()["code"] == "empty_update"

    # 显式发布：幂等，第二次调用不新增审计
    published = client.post(f"/console/announcements/{ann_id}/publish", headers=headers)
    assert published.json()["status"] == "published"
    latest_audit("announcement_publish", "announcement", ann_id)
    audit_count = AuditLog.objects.filter(
        action="announcement_publish", target_type="announcement", target_id=str(ann_id)
    ).count()
    client.post(f"/console/announcements/{ann_id}/publish", headers=headers)
    assert AuditLog.objects.filter(
        action="announcement_publish", target_type="announcement", target_id=str(ann_id)
    ).count() == audit_count

    # 下架回草稿 + 删除
    assert client.post(f"/console/announcements/{ann_id}/unpublish",
                       headers=headers).json()["status"] == "draft"
    latest_audit("announcement_unpublish", "announcement", ann_id)
    assert client.delete(f"/console/announcements/{ann_id}", headers=headers).status_code == 200
    latest_audit("announcement_delete", "announcement", ann_id)
    assert client.patch(f"/console/announcements/{ann_id}", json={"title": "x"},
                        headers=headers).status_code == 404


def test_public_announcements_visibility_cache_and_preview(client, student_token, admin_token):
    headers = auth(admin_token)
    now = timezone.now()

    def create(title, **overrides):
        body = {"title": title, "content": "公开可见性探针正文", "status": "published"}
        body.update(overrides)
        resp = client.post("/console/announcements", json=body, headers=headers)
        assert resp.status_code == 200
        return resp.json()

    draft = create("C4探针-草稿", status="draft")
    pinned = create("C4探针-置顶已发布", isPinned=True)
    future = create("C4探针-未到生效", publishAt=(now + timedelta(days=1)).isoformat())
    expired = create("C4探针-已过期", expireAt=(now - timedelta(days=1)).isoformat())

    # 匿名公开集：草稿/未生效/已过期全部剔除，置顶排第一
    public = client.get("/announcements").json()
    public_titles = [row["title"] for row in public]
    assert public_titles[0] == pinned["title"]
    assert draft["title"] not in public_titles
    assert future["title"] not in public_titles
    assert expired["title"] not in public_titles
    assert all(set(row) == {"id", "title", "content", "isPinned", "publishAt", "createdAt"}
               for row in public)

    # 写操作主动失效缓存：再建一条已发布公告，匿名立即可见（无需等 60s）
    before = len(public)
    create("C4探针-缓存失效验证")
    assert len(client.get("/announcements").json()) == before + 1

    # 预览四态：匿名 403、学生 403、坏令牌 401、admin 并入草稿
    assert client.get("/announcements?preview=1").status_code == 403
    assert client.get("/announcements?preview=1", headers=auth(student_token)).status_code == 403
    assert client.get("/announcements?preview=1",
                      headers=auth("bad.token.value")).status_code == 401
    preview = client.get("/announcements?preview=1", headers=headers)
    assert preview.status_code == 200
    assert draft["title"] in [row["title"] for row in preview.json()]


# ---------- AI 运营内容 ----------
def test_ai_content_get_put_validation_and_db_first(client, admin_token):
    headers = auth(admin_token)
    cap_url = f"/console/ai-content/{AiContentKey.CAPABILITIES}"
    sug_url = f"/console/ai-content/{AiContentKey.SUGGESTED_QUESTIONS}"

    # 迁移播种：5 张能力卡、4 组提问，无修改人
    cap = client.get(cap_url, headers=headers).json()
    sug = client.get(sug_url, headers=headers).json()
    assert len(cap["payload"]) == 5 and cap["updatedByName"] is None
    assert len(sug["payload"]) == 4

    # 未知 key → 404（GET/PUT 同口径）
    assert client.get("/console/ai-content/not_exist", headers=headers).status_code == 404
    assert client.put("/console/ai-content/not_exist", json={"payload": []},
                      headers=headers).status_code == 404

    # 结构校验：空数组、提问组缺字段、能力卡缺字段全部 422
    assert client.put(sug_url, json={"payload": []},
                      headers=headers).json()["code"] == "ai_payload_invalid"
    assert client.put(sug_url, json={"payload": [{"group": "g", "questions": []}]},
                      headers=headers).json()["code"] == "ai_payload_invalid"
    assert client.put(cap_url, json={"payload": [{"key": "x", "title": "t"}]},
                      headers=headers).json()["code"] == "ai_payload_invalid"

    # 合法整存：修改人落 admin，审计 target_id 存 key
    new_payload = [{"group": "探针分组", "questions": ["探针问题 A", "探针问题 B"]}]
    saved = client.put(sug_url, json={"payload": new_payload}, headers=headers)
    assert saved.status_code == 200 and saved.json()["updatedByName"]
    latest_audit("ai_content_update", "ai_content", AiContentKey.SUGGESTED_QUESTIONS)

    # 控制台与公开端点都 DB 优先读到新内容；常量兜底路径仍可返回原结构
    assert client.get(sug_url, headers=headers).json()["payload"] == new_payload
    public_suggestions = client.get("/ai/suggestions").json()
    assert public_suggestions == new_payload
    assert len(client.get("/ai/capabilities").json()) == 5
    assert AiContentSetting.objects.get(key=AiContentKey.SUGGESTED_QUESTIONS).payload == new_payload


# ---------- /news 合并 ----------
def test_news_merges_pinned_announcements(client, admin_token):
    headers = auth(admin_token)
    pinned = client.post("/console/announcements", json={
        "title": "C4探针新闻-置顶", "content": "x", "status": "published", "isPinned": True,
    }, headers=headers).json()
    client.post("/console/announcements", json={
        "title": "C4探针新闻-草稿", "content": "x", "status": "draft",
    }, headers=headers)

    news = client.get("/news").json()
    assert len(news) <= 5 and all(row["dot"] for row in news)
    # 置顶公告无视日期排序浮到第一位，带 ochre 圆点与 type 判别
    assert news[0]["title"] == pinned["title"]
    assert news[0]["dot"] == "ochre" and news[0]["type"] == "announcement"
    # 草稿不进动态流；派生动态 type 为 None
    assert all(row["title"] != "C4探针新闻-草稿" for row in news)
    assert all(row["type"] in (None, "announcement") for row in news)


# ---------- cleanup_smoke C4 口径（用例事务回滚，不影响会话级种子数据） ----------
def test_cleanup_smoke_removes_c4_smoke_rows():
    Announcement.objects.create(title="冒烟公告-探针", content="x")
    Announcement.objects.create(title="保留公告-探针", content="x")

    call_command("cleanup_smoke", verbosity=0)

    remaining_ann = list(Announcement.objects.values_list("title", flat=True))
    assert remaining_ann == ["保留公告-探针"]
