"""管理控制台：AdminAuth 角色矩阵 + summary 概览口径 + C2 用户管理/审计闭环。

与教师工作台测试同构：API 级跨 app 测试统一放 common/tests 共享 api_world 夹具。
每个写端点都做角色矩阵四连（匿名 401 / 学生 403 / 教师 403 / admin 200），
写操作额外断言 AuditLog 留痕，自降权/自停用断言 409。
"""

import pytest

from apps.accounts.models import AuditLog, User
from apps.common.choices import UserRole

pytestmark = pytest.mark.django_db


def auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


# ---------- C1：概览摘要 ----------
# ---------- 角色矩阵：匿名 401 / 学生 403 / 教师 403 / 管理员 200 ----------
def test_console_summary_role_matrix(client, student_token, teacher_token, admin_token):
    assert client.get("/console/summary").status_code == 401
    assert client.get("/console/summary", headers=auth(student_token)).status_code == 403
    assert client.get("/console/summary", headers=auth(teacher_token)).status_code == 403

    ok = client.get("/console/summary", headers=auth(admin_token))
    assert ok.status_code == 200
    body = ok.json()
    assert {
        "users", "students", "teachers", "admins", "entries", "works",
        "pendingReviews", "pendingClaims", "pendingComments", "auditLogs7d",
    } == set(body)


def test_console_summary_reflects_seed_world(client, admin_token):
    body = client.get("/console/summary", headers=auth(admin_token)).json()

    # seed_demo：30 学生 + 2 教师 + 1 管理员（demo_admin）
    assert body["users"] == 33
    assert body["students"] == 30
    assert body["teachers"] == 2
    assert body["admins"] == 1
    # 演示工厂的 166 可见条目与 36 合成作品（含未发布，故控制台口径不过滤状态）
    assert body["entries"] >= 166
    assert body["works"] == 36
    assert isinstance(body["pendingReviews"], int)
    assert isinstance(body["auditLogs7d"], int)


# ---------- C2：用户列表 ----------
def test_console_users_role_matrix(client, student_token, teacher_token, admin_token):
    assert client.get("/console/users").status_code == 401
    assert client.get("/console/users", headers=auth(student_token)).status_code == 403
    assert client.get("/console/users", headers=auth(teacher_token)).status_code == 403

    ok = client.get("/console/users", headers=auth(admin_token))
    assert ok.status_code == 200
    assert set(ok.json()) == {"items", "total", "page", "pageSize"}


def test_console_users_seed_pagination_and_filters(client, admin_token):
    base = client.get("/console/users?page=1&pageSize=10", headers=auth(admin_token)).json()
    assert base["total"] == 33
    assert len(base["items"]) == 10 and base["page"] == 1 and base["pageSize"] == 10

    row = base["items"][0]
    assert {"id", "username", "displayName", "role", "isActive", "isSynthetic", "createdAt"} <= set(row)
    assert row["isActive"] is True and isinstance(row["isSynthetic"], bool) and row["createdAt"]

    # 角色筛选：种子世界恰有 1 个管理员
    admins = client.get("/console/users?role=admin", headers=auth(admin_token)).json()
    assert admins["total"] == 1 and admins["items"][0]["username"] == "demo_admin"

    # 关键词命中用户名/展示名；无命中返回空页
    hit = client.get("/console/users?keyword=demo_admin", headers=auth(admin_token)).json()
    assert hit["total"] == 1 and hit["items"][0]["role"] == UserRole.ADMIN
    miss = client.get("/console/users?keyword=不存在的用户xyz", headers=auth(admin_token)).json()
    assert miss["total"] == 0 and miss["items"] == []

    # 状态筛选：种子账号全部启用
    assert client.get("/console/users?status=active", headers=auth(admin_token)).json()["total"] == 33
    assert client.get("/console/users?status=inactive", headers=auth(admin_token)).json()["total"] == 0


# ---------- C2：管理员建账号 ----------
def test_console_create_user_role_matrix(client, student_token, teacher_token):
    payload = {"username": "c2_matrix_probe", "password": "demo123456", "role": "teacher"}
    assert client.post("/console/users", json=payload).status_code == 401
    assert client.post("/console/users", json=payload, headers=auth(student_token)).status_code == 403
    assert client.post("/console/users", json=payload, headers=auth(teacher_token)).status_code == 403


def test_console_create_user_happy_path_and_audit(client, admin_token):
    resp = client.post(
        "/console/users",
        json={
            "username": "c2_new_teacher",
            "password": "demo123456",
            "displayName": "C2 新建教师",
            "role": "teacher",
            "school": "齐鲁文化职业学院",
        },
        headers=auth(admin_token),
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["username"] == "c2_new_teacher" and body["role"] == "teacher"
    assert body["isActive"] is True and body["isSynthetic"] is False

    # 新账号可登录
    login = client.post("/auth/login", json={"username": "c2_new_teacher", "password": "demo123456"})
    assert login.status_code == 200 and login.json()["user"]["role"] == "teacher"

    # 审计留痕：actor=demo_admin，action/target 正确
    admin = User.objects.get(username="demo_admin")
    log = AuditLog.objects.filter(action="user_create", target_type="user", target_id=str(body["id"])).first()
    assert log is not None and log.actor_id == admin.id
    assert log.detail["role"] == "teacher" and log.detail["username"] == "c2_new_teacher"

    # 审计查询端点能按动作捞回该行
    listed = client.get("/console/audit-logs?action=user_create", headers=auth(admin_token)).json()
    assert listed["total"] >= 1
    assert any(item["targetId"] == str(body["id"]) and item["actorName"] == "平台管理员" for item in listed["items"])


def test_console_create_user_rejects_duplicate_weak_bad_role_and_blank(client, admin_token):
    # 用户名冲突
    dup = client.post(
        "/console/users",
        json={"username": "demo_admin", "password": "demo123456", "role": "admin"},
        headers=auth(admin_token),
    )
    assert dup.status_code == 409 and dup.json()["code"] == "username_taken"

    # 弱密码（过短 + 纯数字）
    weak = client.post(
        "/console/users",
        json={"username": "c2_weak_pwd", "password": "123", "role": "student"},
        headers=auth(admin_token),
    )
    assert weak.status_code == 422 and weak.json()["code"] == "weak_password"

    # 非法角色
    bad_role = client.post(
        "/console/users",
        json={"username": "c2_bad_role", "password": "demo123456", "role": "superhero"},
        headers=auth(admin_token),
    )
    assert bad_role.status_code == 422 and bad_role.json()["code"] == "role_not_allowed"

    # 空白用户名
    blank = client.post(
        "/console/users",
        json={"username": "   ", "password": "demo123456", "role": "student"},
        headers=auth(admin_token),
    )
    assert blank.status_code == 422 and blank.json()["code"] == "username_required"


def test_console_create_user_is_the_only_admin_source(client, admin_token):
    resp = client.post(
        "/console/users",
        json={"username": "c2_new_admin", "password": "demo123456", "displayName": "C2 新管理员",
              "role": "admin"},
        headers=auth(admin_token),
    )
    assert resp.status_code == 200 and resp.json()["role"] == "admin"

    login = client.post("/auth/login", json={"username": "c2_new_admin", "password": "demo123456"})
    new_admin_token = login.json()["token"]
    # 新管理员直接够得着控制台
    assert client.get("/console/summary", headers=auth(new_admin_token)).status_code == 200


# ---------- C2：用户修正 ----------
def test_console_update_user_role_matrix(client, student_token, teacher_token, admin_token):
    target = User.objects.filter(role=UserRole.STUDENT).first()
    payload = {"role": "teacher"}
    assert client.patch(f"/console/users/{target.id}", json=payload).status_code == 401
    assert client.patch(f"/console/users/{target.id}", json=payload,
                        headers=auth(student_token)).status_code == 403
    assert client.patch(f"/console/users/{target.id}", json=payload,
                        headers=auth(teacher_token)).status_code == 403
    assert client.patch(f"/console/users/{target.id}", json=payload,
                        headers=auth(admin_token)).status_code == 200


def test_console_update_user_role_and_profile_with_audit(client, admin_token):
    target = User.objects.filter(role=UserRole.STUDENT).first()
    resp = client.patch(
        f"/console/users/{target.id}",
        json={"role": "teacher", "displayName": "C2 改名教师", "school": "新学校"},
        headers=auth(admin_token),
    )
    assert resp.status_code == 200 and resp.json()["role"] == "teacher"

    target.refresh_from_db()
    assert target.role == UserRole.TEACHER
    assert target.display_name == "C2 改名教师" and target.school == "新学校"

    log = AuditLog.objects.filter(action="user_update", target_type="user", target_id=str(target.id)).latest("id")
    assert log.detail["changes"]["role"] == {"from": "student", "to": "teacher"}
    assert log.detail["changes"]["displayName"]["to"] == "C2 改名教师"


def test_console_update_user_deactivation_blocks_login_then_restore(client, admin_token):
    target = User.objects.create(username="c2_toggle_user", role=UserRole.STUDENT)
    target.set_password("demo123456")
    target.save()

    off = client.patch(f"/console/users/{target.id}", json={"isActive": False}, headers=auth(admin_token))
    assert off.status_code == 200 and off.json()["isActive"] is False
    blocked = client.post("/auth/login", json={"username": "c2_toggle_user", "password": "demo123456"})
    assert blocked.status_code == 401 and blocked.json()["code"] == "bad_credentials"

    on = client.patch(f"/console/users/{target.id}", json={"isActive": True}, headers=auth(admin_token))
    assert on.status_code == 200 and on.json()["isActive"] is True
    assert client.post("/auth/login", json={"username": "c2_toggle_user",
                                            "password": "demo123456"}).status_code == 200


def test_console_self_demote_and_self_deactivate_are_conflict(client, admin_token):
    admin = User.objects.get(username="demo_admin")

    demote = client.patch(f"/console/users/{admin.id}", json={"role": "student"}, headers=auth(admin_token))
    assert demote.status_code == 409 and demote.json()["code"] == "self_demote_forbidden"

    deactivate = client.patch(f"/console/users/{admin.id}", json={"isActive": False},
                              headers=auth(admin_token))
    assert deactivate.status_code == 409 and deactivate.json()["code"] == "self_deactivate_forbidden"

    # 自身未受影响
    admin.refresh_from_db()
    assert admin.role == UserRole.ADMIN and admin.is_active is True


def test_console_update_user_missing_and_empty_payload(client, admin_token):
    missing = client.patch("/console/users/999999", json={"role": "teacher"}, headers=auth(admin_token))
    assert missing.status_code == 404 and missing.json()["code"] == "user_not_found"

    target = User.objects.filter(role=UserRole.STUDENT).first()
    empty = client.patch(f"/console/users/{target.id}", json={}, headers=auth(admin_token))
    assert empty.status_code == 422 and empty.json()["code"] == "empty_update"


# ---------- C2：审计日志 ----------
def test_console_audit_logs_role_matrix(client, student_token, teacher_token, admin_token):
    assert client.get("/console/audit-logs").status_code == 401
    assert client.get("/console/audit-logs", headers=auth(student_token)).status_code == 403
    assert client.get("/console/audit-logs", headers=auth(teacher_token)).status_code == 403

    ok = client.get("/console/audit-logs", headers=auth(admin_token))
    assert ok.status_code == 200
    assert set(ok.json()) == {"items", "total", "page", "pageSize"}


def test_console_audit_logs_filters_and_time_window(client, admin_token):
    admin = User.objects.get(username="demo_admin")
    # 先制造两条可过滤的审计
    created = client.post(
        "/console/users",
        json={"username": "c2_audit_probe", "password": "demo123456", "role": "student"},
        headers=auth(admin_token),
    ).json()
    client.patch(f"/console/users/{created['id']}", json={"displayName": "审计探针改名"},
                 headers=auth(admin_token))

    by_action = client.get("/console/audit-logs?action=user_update", headers=auth(admin_token)).json()
    assert by_action["total"] >= 1
    assert all(item["action"] == "user_update" for item in by_action["items"])

    by_target = client.get("/console/audit-logs?targetType=user", headers=auth(admin_token)).json()
    assert by_target["total"] >= 2 and all(item["targetType"] == "user" for item in by_target["items"])

    by_actor = client.get(f"/console/audit-logs?actorId={admin.id}", headers=auth(admin_token)).json()
    assert by_actor["total"] >= 2 and all(item["actorId"] == admin.id for item in by_actor["items"])

    # 时间区间：远古下界全量纳入（与不带过滤同口径）、2000 年上界全部排除
    unfiltered = client.get("/console/audit-logs", headers=auth(admin_token)).json()
    ancient = client.get("/console/audit-logs?dateFrom=2000-01-01T00:00:00",
                         headers=auth(admin_token)).json()
    assert ancient["total"] == unfiltered["total"]
    before_all = client.get("/console/audit-logs?dateTo=2000-01-01T00:00:00",
                            headers=auth(admin_token)).json()
    assert before_all["total"] == 0
