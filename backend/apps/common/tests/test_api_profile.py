"""个人中心：收藏/投稿/作品/评论/计数 + 站内通知已读闭环与归属校验。"""

import pytest

from apps.accounts.models import Notification
from apps.entries.models import Entry
from apps.interaction.models import Comment
from apps.reviews.models import ReviewTask

pytestmark = pytest.mark.django_db


def auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def login(client, username: str) -> str:
    resp = client.post(
        "/auth/login", json={"username": username, "password": "demo123456"}
    )
    assert resp.status_code == 200
    return resp.json()["token"]


def test_profile_endpoints_require_login(client):
    assert client.get("/users/me/favorites").status_code == 401
    assert client.get("/notifications").status_code == 401
    assert client.get("/users/me/stats").status_code == 401


def test_favorites_list_reflects_toggle(client, student_token):
    entry = Entry.objects.filter(status="published").first()
    before = client.get("/users/me/favorites", headers=auth(student_token)).json()["total"]

    client.post(f"/entries/{entry.id}/favorite", headers=auth(student_token))
    page = client.get("/users/me/favorites", headers=auth(student_token)).json()
    assert page["total"] == before + 1 and any(item["id"] == entry.id for item in page["items"])

    client.post(f"/entries/{entry.id}/favorite", headers=auth(student_token))
    after = client.get("/users/me/favorites", headers=auth(student_token)).json()
    assert after["total"] == before and all(item["id"] != entry.id for item in after["items"])


def test_submissions_and_works_and_comments(client, student_token):
    region = Entry.objects.values_list("region_id", flat=True).first()
    created = client.post(
        "/entries",
        json={
            "title": "个人中心投稿测试",
            "categoryKey": "legend",
            "adcode": region,
            "regionName": "测试地区",
            "summary": "摘要",
            "content": "正文",
            "tags": [],
        },
        headers=auth(student_token),
    ).json()

    submissions = client.get("/users/me/submissions", headers=auth(student_token)).json()
    assert submissions["total"] >= 1
    mine = next(item for item in submissions["items"] if item["id"] == created["id"])
    assert mine["status"] == "pending"

    # 种子作品按学生轮转分配，至少能取回自己的作品行
    works = client.get("/users/me/works", headers=auth(student_token)).json()
    assert works["total"] >= 1 and all("workType" in item for item in works["items"])

    entry = Entry.objects.filter(status="published").first()
    client.post(
        f"/entries/{entry.id}/comments",
        json={"content": "个人中心评论测试", "type": "comment"},
        headers=auth(student_token),
    )
    comments = client.get("/users/me/comments", headers=auth(student_token)).json()
    assert any(c["content"] == "个人中心评论测试" and c["entryTitle"] for c in comments)


def test_stats_counters(client, student_token):
    stats = client.get("/users/me/stats", headers=auth(student_token)).json()
    assert {"favorites", "submissions", "works", "comments", "claims", "unreadNotifications"} <= set(stats)
    assert stats["works"] >= 1  # 种子轮转作品


def test_notification_read_flow_and_ownership(client, student_token, teacher_token):
    # 学生投稿 → 教师通过 → 审核通知落库
    region = Entry.objects.values_list("region_id", flat=True).first()
    entry_id = client.post(
        "/entries",
        json={
            "title": "通知闭环测试",
            "categoryKey": "legend",
            "adcode": region,
            "regionName": "测试地区",
            "summary": "摘要",
            "content": "正文",
            "tags": [],
        },
        headers=auth(student_token),
    ).json()["id"]
    task = ReviewTask.objects.get(target_type="entry", target_id=entry_id)
    approve = client.post(
        f"/workspace/review/tasks/{task.id}/approve",
        json={"comment": "同意"},
        headers=auth(teacher_token),
    )
    assert approve.status_code == 200

    listing = client.get("/notifications", headers=auth(student_token)).json()
    assert listing["total"] >= 1
    note = listing["items"][0]
    assert note["isRead"] is False and note["category"] == "review"

    stats = client.get("/users/me/stats", headers=auth(student_token)).json()
    assert stats["unreadNotifications"] >= 1

    read_resp = client.post(f"/notifications/{note['id']}/read", headers=auth(student_token))
    assert read_resp.status_code == 200 and read_resp.json()["isRead"] is True
    assert (
        client.get("/users/me/stats", headers=auth(student_token)).json()["unreadNotifications"]
        == listing["total"] - 1
    )

    # 通知归属隔离：其他学生读不到这条通知
    other_token = login(client, "demo_student_02")
    assert (
        client.post(f"/notifications/{note['id']}/read", headers=auth(other_token)).status_code
        == 404
    )

    # 全部已读幂等：再调一次 updated=0
    first = client.post("/notifications/read-all", headers=auth(student_token)).json()
    second = client.post("/notifications/read-all", headers=auth(student_token)).json()
    assert first["updated"] >= 0 and second["updated"] == 0
    assert Notification.objects.get(id=note["id"]).read_at is not None
    # 教师视角看不到学生的通知
    assert client.get("/notifications", headers=auth(teacher_token)).json()["total"] == 0


def test_comment_moderation_creates_hidden_notification(client, student_token, teacher_token):
    """评论被隐藏时作者收到 comment 类通知（联动工作台审核动作）。"""
    comment = Comment.objects.filter(status="pending").select_related("entry").first()
    assert comment is not None
    # 种子评论作者即演示学生，切换到对应账号验证通知
    owner_token = login(client, comment.user.username)
    client.post(
        f"/workspace/comments/{comment.id}/hide",
        json={"reason": "测试隐藏通知"},
        headers=auth(teacher_token),
    )
    notes = client.get("/notifications", headers=auth(owner_token)).json()["items"]
    assert any(n["category"] == "comment" and n["isRead"] is False for n in notes)
