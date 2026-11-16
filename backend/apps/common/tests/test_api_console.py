"""管理控制台：AdminAuth 角色矩阵 + summary 概览口径。

与教师工作台测试同构：API 级跨 app 测试统一放 common/tests 共享 api_world 夹具。
"""

import pytest

pytestmark = pytest.mark.django_db


def auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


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
