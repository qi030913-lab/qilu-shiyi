"""认证与角色矩阵：JWT 校验、登录注册、学生/教师/匿名越权防护。"""

import pytest

from apps.accounts.models import User
from apps.common.api_security import issue_token
from apps.entries.models import Entry
from apps.interaction.models import Comment
from apps.reviews.models import ReviewTask

pytestmark = pytest.mark.django_db


def auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def test_login_bad_credentials_and_success(client):
    bad = client.post("/auth/login", json={"username": "demo_student_01", "password": "wrong"})
    assert bad.status_code == 401
    assert bad.json()["code"] == "bad_credentials"

    ok = client.post(
        "/auth/login", json={"username": "demo_student_01", "password": "demo123456"}
    ).json()
    assert ok["token"].count(".") == 2
    assert ok["user"]["username"] == "demo_student_01"
    assert ok["user"]["role"] == "student"


def test_me_requires_valid_token(client, student_token):
    assert client.get("/users/me").status_code == 401
    assert client.get("/users/me", headers=auth(student_token + "x")).status_code == 401

    user = User.objects.get(username="demo_student_01")
    expired = issue_token(user, ttl=-10)
    expired_resp = client.get("/users/me", headers=auth(expired))
    assert expired_resp.status_code == 401
    assert expired_resp.json()["code"] == "token_expired"

    me = client.get("/users/me", headers=auth(student_token)).json()
    assert me["displayName"] and me["school"]


def test_register_flow_and_guardrails(client):
    payload = {"username": "newcomer_2026", "password": "Strong#2026", "role": "student"}
    created = client.post("/auth/register", json=payload)
    assert created.status_code == 200
    assert created.json()["user"]["username"] == "newcomer_2026"

    # 重名 409
    assert client.post("/auth/register", json=payload).status_code == 409
    # 弱密码 422
    weak = client.post(
        "/auth/register", json={"username": "weakling", "password": "123", "role": "student"}
    )
    assert weak.status_code == 422 and weak.json()["code"] == "weak_password"
    # 自助注册不允许管理员
    admin = client.post(
        "/auth/register",
        json={"username": "sneaky_admin", "password": "Strong#2026", "role": "admin"},
    )
    assert admin.status_code == 422 and admin.json()["code"] == "role_not_allowed"
    # 自助注册不允许教师（审核权限须由管理员在控制台开通，防自助提权）
    teacher = client.post(
        "/auth/register",
        json={"username": "sneaky_teacher", "password": "Strong#2026", "role": "teacher"},
    )
    assert teacher.status_code == 422 and teacher.json()["code"] == "role_not_allowed"


def test_comment_requires_login_and_recounts(client, student_token):
    entry = Entry.objects.filter(status="published").first()
    before = entry.comment_count

    assert client.post(f"/entries/{entry.id}/comments", json={"content": "hi"}).status_code == 401
    resp = client.post(
        f"/entries/{entry.id}/comments",
        json={"content": "接口测试评论", "type": "comment"},
        headers=auth(student_token),
    )
    assert resp.status_code == 200
    assert resp.json()["author"]

    entry.refresh_from_db()
    assert entry.comment_count == before + 1
    assert any(c["id"] == resp.json()["id"] for c in client.get(f"/entries/{entry.id}/comments").json())


def test_like_and_favorite_are_toggles(client, student_token):
    entry = Entry.objects.filter(status="published").first()
    url_like, url_fav = f"/entries/{entry.id}/like", f"/entries/{entry.id}/favorite"

    first = client.post(url_like, headers=auth(student_token)).json()
    assert first["active"] is True
    second = client.post(url_like, headers=auth(student_token)).json()
    assert second["active"] is False
    assert first["count"] == second["count"] + 1

    fav = client.post(url_fav, headers=auth(student_token)).json()
    assert fav["active"] is True
    # 匿名拒绝
    assert client.post(url_fav).status_code == 401


def test_student_submission_creates_pending_and_review_task(client, student_token):
    assert client.post("/entries", json={"title": "x"}).status_code == 401

    region = Entry.objects.values_list("region_id", flat=True).first()
    payload = {
        "title": "接口投稿测试条目",
        "categoryKey": "legend",
        "adcode": region,
        "regionName": "测试地区",
        "summary": "摘要",
        "content": "正文内容",
        "tags": ["接口测试"],
    }
    resp = client.post("/entries", json=payload, headers=auth(student_token))
    assert resp.status_code == 200
    assert resp.json()["status"] == "pending"
    entry_id = resp.json()["id"]
    assert ReviewTask.objects.filter(target_type="entry", target_id=entry_id).exists()

    bad = client.post(
        "/entries", json={**payload, "categoryKey": "nope"}, headers=auth(student_token)
    )
    assert bad.status_code == 422 and bad.json()["code"] == "unknown_category"


def test_claim_role_matrix_and_duplicate(client, student_token, teacher_token):
    entry = Entry.objects.filter(status="published").first()
    url = f"/entries/{entry.id}/claims"

    # 匿名 401
    assert client.post(url, json={"reason": "希望参与该条目的田野续写工作"}).status_code == 401
    # 教师不能认领 403
    assert client.post(url, json={"reason": "希望参与该条目的田野续写工作"}, headers=auth(teacher_token)).status_code == 403

    # 学生认领成功
    ok = client.post(url, json={"reason": "想参与这条条目的续写与资料补充"}, headers=auth(student_token))
    assert ok.status_code == 200
    assert ok.json()["status"] == "pending"
    # 重复认领 409
    dup = client.post(url, json={"reason": "再次申请参与该条目续写"}, headers=auth(student_token))
    assert dup.status_code == 409 and dup.json()["code"] == "claim_duplicate"

    # 学生只看自己的，教师看全部
    student_claims = client.get("/claims", headers=auth(student_token)).json()
    teacher_claims = client.get("/claims", headers=auth(teacher_token)).json()
    assert len(student_claims) == 1
    assert len(teacher_claims) >= len(student_claims)
    assert client.get("/claims").status_code == 401


def test_claim_reason_required_and_active_limit(client, student_token):
    entries = list(Entry.objects.filter(status="published").order_by("id")[:4])
    assert len(entries) >= 4
    # 理由过短 422
    short = client.post(
        f"/entries/{entries[0].id}/claims", json={"reason": "续写"}, headers=auth(student_token)
    )
    assert short.status_code == 422
    # 连续认领 3 条成功
    for e in entries[:3]:
        ok = client.post(
            f"/entries/{e.id}/claims",
            json={"reason": "希望参与该条目的田野续写与资料补充"},
            headers=auth(student_token),
        )
        assert ok.status_code == 200
    # 第 4 条触发上限 409
    limit = client.post(
        f"/entries/{entries[3].id}/claims",
        json={"reason": "希望参与该条目的田野续写与资料补充"},
        headers=auth(student_token),
    )
    assert limit.status_code == 409 and limit.json()["code"] == "claim_limit_reached"


def test_comment_empty_rejected_and_delete_own(client, student_token):
    entry = Entry.objects.filter(status="published").first()
    url = f"/entries/{entry.id}/comments"
    # 空内容 422
    empty = client.post(url, json={"content": "   "}, headers=auth(student_token))
    assert empty.status_code == 422 and empty.json()["code"] == "comment_required"

    created = client.post(url, json={"content": "待删除的测试评论"}, headers=auth(student_token)).json()
    cid = created["id"]
    assert created["userId"] is not None
    before = Entry.objects.get(id=entry.id).comment_count

    # 匿名删除 401
    assert client.delete(f"{url}/{cid}").status_code == 401
    # 本人删除成功并联动计数
    ok = client.delete(f"{url}/{cid}", headers=auth(student_token))
    assert ok.status_code == 200 and ok.json()["deleted"] is True
    assert Entry.objects.get(id=entry.id).comment_count == before - 1
    assert not Comment.objects.filter(id=cid).exists()
    # 重复删除 404
    assert client.delete(f"{url}/{cid}", headers=auth(student_token)).status_code == 404
