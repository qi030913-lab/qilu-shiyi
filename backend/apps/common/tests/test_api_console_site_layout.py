"""管理控制台 C5 站点装修：SiteLayout 单例双 JSON 树全链路 + /topics 与 topicKey 补链。

覆盖：
- 迁移播种值与 services.default_tree() 逐项同值（防双源漂移）；
- 四个控制台端点角色矩阵四连（匿名 401 / 学生 403 / 教师 403 / admin 200）；
- 白名单校验：非法 key、越界 pageSize/列数、path 篡改、结构缺失全部 422 整体拒绝；
- 缺键深合并容忍旧树；草稿/发布/版本冲突 409/复位/审计；
- 公开 GET /site/layout 缓存与预览四态；
- GET /topics、CategoryOut.subtitle、list_entries topicKey 过滤。

django_db 用例整体包在回滚事务里；services 的 60s 进程缓存跨用例存活，
逐用例失效，避免命中上一条已回滚用例缓存的字典。
"""

from copy import deepcopy

import pytest
from django.core.management import call_command

from apps.accounts.models import AuditLog
from apps.common.choices import EntryStatus
from apps.entries.models import Entry, EntryTopic
from apps.siteops import services
from apps.siteops.models import SiteLayout

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def reset_siteops_cache():
    services.invalidate_public_cache()
    yield
    services.invalidate_public_cache()


def auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def latest_audit(action: str) -> AuditLog:
    return AuditLog.objects.filter(action=action, target_type="site_layout").latest("id")


@pytest.fixture()
def default_tree() -> dict:
    return services.default_tree()


# ---------- 迁移播种 ----------
def test_seed_layout_matches_default_tree(client, admin_token, default_tree):
    layout = SiteLayout.objects.get(id=services.SITE_LAYOUT_ID)
    assert layout.version == 0
    assert layout.draft == default_tree
    assert layout.published == default_tree
    assert layout.draft_updated_by_id is None and layout.published_by_id is None

    resp = client.get("/console/site-layout", headers=auth(admin_token))
    assert resp.status_code == 200
    body = resp.json()
    assert set(body) == {
        "draft", "published", "version",
        "draftUpdatedAt", "draftUpdatedByName", "publishedAt", "publishedByName",
    }
    assert body["draft"] == default_tree and body["published"] == default_tree
    assert body["version"] == 0
    assert body["draftUpdatedByName"] is None and body["publishedByName"] is None


# ---------- 角色矩阵 ----------
def test_site_layout_console_role_matrix(client, student_token, teacher_token, admin_token, default_tree):
    # GET
    assert client.get("/console/site-layout").status_code == 401
    assert client.get("/console/site-layout", headers=auth(student_token)).status_code == 403
    assert client.get("/console/site-layout", headers=auth(teacher_token)).status_code == 403
    assert client.get("/console/site-layout", headers=auth(admin_token)).status_code == 200

    # PUT draft：非 admin 在鉴权层即拒，不产生任何写入
    put_body = {"tree": default_tree}
    assert client.put("/console/site-layout/draft", json=put_body).status_code == 401
    assert client.put("/console/site-layout/draft", json=put_body,
                      headers=auth(student_token)).status_code == 403
    assert client.put("/console/site-layout/draft", json=put_body,
                      headers=auth(teacher_token)).status_code == 403

    # publish / reset 同样四连中的前三连
    pub_body = {"expectedVersion": 0}
    assert client.post("/console/site-layout/publish", json=pub_body).status_code == 401
    assert client.post("/console/site-layout/publish", json=pub_body,
                       headers=auth(student_token)).status_code == 403
    assert client.post("/console/site-layout/draft/reset",
                       headers=auth(teacher_token)).status_code == 403


# ---------- 白名单与数值校验：脏树整体拒绝、库内不变 ----------
def test_validate_rejects_illegal_keys_and_ranges(client, admin_token, default_tree):
    headers = auth(admin_token)

    def put(tree) -> dict:
        return client.put("/console/site-layout/draft", json={"tree": tree}, headers=headers).json()

    # 顶层未知键
    bad = deepcopy(default_tree)
    bad["unknownBranch"] = {}
    assert put(bad)["code"] == "layout_validation_failed"

    # nav 发明新 key
    bad = deepcopy(default_tree)
    bad["nav"]["main"][0]["key"] = "home_v2"
    assert put(bad)["code"] == "layout_validation_failed"

    # section key 不在白名单
    bad = deepcopy(default_tree)
    bad["home"]["sections"][0]["key"] = "heroine"
    assert put(bad)["code"] == "layout_validation_failed"

    # strip tab key 白名单
    bad = deepcopy(default_tree)
    bad["home"]["strip"]["tabs"][0]["key"] = "featured_v2"
    assert put(bad)["code"] == "layout_validation_failed"

    # 专题 chip key 必须对齐 Topic 表
    bad = deepcopy(default_tree)
    bad["home"]["filterPanel"]["topicChips"][0]["key"] = "yellow_river_v2"
    assert put(bad)["code"] == "layout_validation_failed"

    # nav path 篡改（固定路由契约）
    bad = deepcopy(default_tree)
    bad["nav"]["main"][1]["path"] = "/atlas"
    assert put(bad)["code"] == "layout_validation_failed"

    # pageSize 越界（0 与 25）
    for bad_size in (0, 25):
        bad = deepcopy(default_tree)
        bad["home"]["strip"]["pageSize"] = bad_size
        assert put(bad)["code"] == "layout_validation_failed"

    # 网格列数越界（0 与 13）
    bad = deepcopy(default_tree)
    bad["home"]["strip"]["grid"]["base"] = 13
    assert put(bad)["code"] == "layout_validation_failed"
    bad = deepcopy(default_tree)
    bad["home"]["cats"]["grid"]["lg"] = 0
    assert put(bad)["code"] == "layout_validation_failed"

    # footerQuick 切片倒置 / 越界
    bad = deepcopy(default_tree)
    bad["nav"]["footerQuick"]["sliceStart"] = 6
    assert put(bad)["code"] == "layout_validation_failed"

    # 非对象树：Pydantic 入参层即拒（422 validation_error），不进服务层白名单校验
    assert client.put("/console/site-layout/draft", json={"tree": ["not", "a", "dict"]},
                      headers=headers).status_code == 422

    # 全部拒绝后库内仍是播种默认树
    layout = SiteLayout.objects.get(id=services.SITE_LAYOUT_ID)
    assert layout.draft == default_tree
    assert layout.version == 0


def test_validate_rejects_missing_required_array_keys(client, admin_token, default_tree):
    headers = auth(admin_token)
    # 数组整体替换语义：提供残缺数组（缺一个 section）不允许，防前端 switchTab 分支断链
    bad = deepcopy(default_tree)
    bad["home"]["sections"] = bad["home"]["sections"][:4]
    resp = client.put("/console/site-layout/draft", json={"tree": bad}, headers=headers)
    assert resp.json()["code"] == "layout_validation_failed"

    # 重复 key
    bad = deepcopy(default_tree)
    bad["nav"]["mobile"][1]["key"] = "home"
    assert client.put("/console/site-layout/draft", json={"tree": bad},
                      headers=headers).json()["code"] == "layout_validation_failed"


def test_deep_merge_fills_missing_branches(client, admin_token, default_tree):
    headers = auth(admin_token)
    # 只提交一个叶子，其余分支缺键：深合并以默认树兜底，保存后整树完整
    sparse = {"branding": {"siteName": "C5探针站点"}}
    saved = client.put("/console/site-layout/draft", json={"tree": sparse}, headers=headers)
    assert saved.status_code == 200
    draft = saved.json()["draft"]
    assert draft["branding"]["siteName"] == "C5探针站点"
    # 未提交分支保持默认值
    assert draft["home"] == default_tree["home"]
    assert draft["nav"] == default_tree["nav"]
    assert draft["branding"]["footer"] == default_tree["branding"]["footer"]


# ---------- 草稿/发布/409/复位/审计/缓存 ----------
def test_draft_save_publish_conflict_reset_and_audit(client, admin_token, default_tree):
    headers = auth(admin_token)

    # 1. 草稿改 pageSize 6→3：draft 变、published 不变、version 仍为 0
    tree = deepcopy(default_tree)
    tree["home"]["strip"]["pageSize"] = 3
    saved = client.put("/console/site-layout/draft", json={"tree": tree}, headers=headers)
    assert saved.status_code == 200
    body = saved.json()
    assert body["draft"]["home"]["strip"]["pageSize"] == 3
    assert body["published"]["home"]["strip"]["pageSize"] == 6
    assert body["version"] == 0
    assert body["draftUpdatedByName"]  # 修改人落 admin
    audit = latest_audit("site_layout_draft_save")
    assert audit.target_id == "1"
    assert "home.strip.pageSize" in audit.detail["changedPaths"]

    # 草稿不影响公开读：匿名拿到的仍是 published 的 6
    public_before = client.get("/site/layout").json()
    assert public_before["home"]["strip"]["pageSize"] == 6

    # 2. 过期令牌发布 → 409
    conflict = client.post("/console/site-layout/publish",
                           json={"expectedVersion": 9}, headers=headers)
    assert conflict.status_code == 409
    assert conflict.json()["code"] == "layout_version_conflict"

    # 3. 正确令牌发布：version 0→1、published 追上 draft、缓存失效公开立即可见
    published = client.post("/console/site-layout/publish",
                            json={"expectedVersion": 0}, headers=headers)
    assert published.status_code == 200
    pub_body = published.json()
    assert pub_body["version"] == 1
    assert pub_body["published"]["home"]["strip"]["pageSize"] == 3
    assert pub_body["publishedByName"]
    pub_audit = latest_audit("site_layout_publish")
    assert pub_audit.detail["fromVersion"] == 0
    assert pub_audit.detail["toVersion"] == 1
    assert pub_audit.detail["oldPublished"]["home"]["strip"]["pageSize"] == 6

    public_after = client.get("/site/layout").json()
    assert public_after["home"]["strip"]["pageSize"] == 3

    # 4. 版本已推进，旧令牌再发布仍是 409
    stale = client.post("/console/site-layout/publish",
                        json={"expectedVersion": 0}, headers=headers)
    assert stale.status_code == 409

    # 5. 再存草稿后复位：draft 回灌为 published，version 不变
    tree2 = deepcopy(default_tree)
    tree2["branding"]["siteName"] = "C5探针未发布改名"
    client.put("/console/site-layout/draft", json={"tree": tree2}, headers=headers)
    reset = client.post("/console/site-layout/draft/reset", headers=headers)
    assert reset.status_code == 200
    reset_body = reset.json()
    assert reset_body["draft"] == reset_body["published"]
    assert reset_body["version"] == 1
    assert reset_body["draft"]["branding"]["siteName"] == "齐鲁拾遗"
    latest_audit("site_layout_draft_reset")


# ---------- 公开端点预览四态 ----------
def test_public_layout_preview_four_states(client, student_token, admin_token, default_tree):
    headers = auth(admin_token)
    # 制造 draft/published 差异
    tree = deepcopy(default_tree)
    tree["branding"]["siteName"] = "C5探针预览站名"
    client.put("/console/site-layout/draft", json={"tree": tree}, headers=headers)

    # 匿名普通读：published 旧值
    anon = client.get("/site/layout")
    assert anon.status_code == 200
    assert anon.json()["branding"]["siteName"] == "齐鲁拾遗"

    # 预览四态：匿名 403、学生 403、坏令牌 401、admin 200 且读到 draft
    assert client.get("/site/layout?preview=1").status_code == 403
    assert client.get("/site/layout?preview=1", headers=auth(student_token)).status_code == 403
    assert client.get("/site/layout?preview=1",
                      headers=auth("bad.token.value")).status_code == 401
    preview = client.get("/site/layout?preview=1", headers=headers)
    assert preview.status_code == 200
    assert preview.json()["branding"]["siteName"] == "C5探针预览站名"


# ---------- reset_site_layout 管理命令 ----------
def test_reset_site_layout_command(default_tree):
    layout = SiteLayout.objects.get(id=services.SITE_LAYOUT_ID)
    layout.draft = {"branding": {"siteName": "命令探针"}}
    layout.published = {"branding": {"siteName": "命令探针-已发布"}}
    layout.version = 7
    layout.save()

    call_command("reset_site_layout", verbosity=0)

    layout.refresh_from_db()
    assert layout.version == 0
    assert layout.draft == default_tree
    assert layout.published == default_tree
    assert layout.draft_updated_by_id is None
    assert layout.published_by_id is None


# ---------- /topics 与 CategoryOut.subtitle ----------
def test_topics_endpoint_and_category_subtitle(client):
    topics = client.get("/topics").json()
    assert [row["key"] for row in topics] == ["yellow_river", "grand_canal", "red"]
    assert all(set(row) == {"key", "label", "sortOrder"} for row in topics)
    assert [row["label"] for row in topics] == ["黄河文化", "运河文化", "红色文化"]

    categories = client.get("/categories").json()
    assert len(categories) == 7
    assert all("subtitle" in row for row in categories)
    food = next(row for row in categories if row["key"] == "food")
    assert food["subtitle"] == "小吃·食俗·老字号"


# ---------- list_entries topicKey 补链（替代原先误传中文 label 作 tag 的坏链路） ----------
def test_list_entries_topic_key_filter(client):
    visible = list(
        Entry.objects.filter(status=EntryStatus.PUBLISHED, deleted_at__isnull=True)
        .order_by("id")[:5]
    )
    assert visible  # api_world 会话种子保证有公开条目
    for entry in visible:
        EntryTopic.objects.create(entry=entry, topic_id="yellow_river")

    resp = client.get("/entries?topicKey=yellow_river&pageSize=24")
    assert resp.status_code == 200
    body = resp.json()
    expected = (
        Entry.objects.filter(status__in=(EntryStatus.PUBLISHED, EntryStatus.FEATURED),
                             deleted_at__isnull=True)
        .filter(entry_topics__topic_id="yellow_river")
        .distinct()
        .count()
    )
    assert body["total"] == expected
    assert {row["id"] for row in body["items"]} == {entry.id for entry in visible}

    # 无关联专题：空结果而非报错
    empty = client.get("/entries?topicKey=grand_canal").json()
    assert empty["total"] == 0 and empty["items"] == []
