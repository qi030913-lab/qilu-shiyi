"""教学看板 7 图端点 + 班级/学生/需关注名单：角色矩阵与聚合口径。"""

import pytest

from apps.accounts.models import User
from apps.stats.models import StudentWatchlist

pytestmark = pytest.mark.django_db


def auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def test_dashboard_role_matrix(client, student_token, teacher_token):
    path = "/workspace/dashboard/usage"
    assert client.get(path).status_code == 401
    assert client.get(path, headers=auth(student_token)).status_code == 403
    assert client.get(path, headers=auth(teacher_token)).status_code == 200


def test_usage_curve_window(client, teacher_token):
    resp = client.get("/workspace/dashboard/usage?days=30", headers=auth(teacher_token))
    assert resp.status_code == 200
    points = resp.json()
    assert len(points) == 30
    assert points[0]["activeUsers"] > 0 and {"date", "views", "asks", "searches"} <= set(points[0])
    # 日期升序
    dates = [p["date"] for p in points]
    assert dates == sorted(dates)


def test_word_cloud_terms(client, teacher_token):
    resp = client.get("/workspace/dashboard/word-cloud", headers=auth(teacher_token))
    assert resp.status_code == 200
    terms = resp.json()
    assert terms and all({"name", "value"} == set(item) for item in terms)
    values = [item["value"] for item in terms]
    assert values == sorted(values, reverse=True)


def test_difficult_top5(client, teacher_token):
    resp = client.get("/workspace/dashboard/difficult", headers=auth(teacher_token))
    assert resp.status_code == 200
    topics = resp.json()
    assert len(topics) == 5
    assert all(item["heat"] > 0 for item in topics)
    heats = [item["heat"] for item in topics]
    assert heats == sorted(heats, reverse=True)


def test_submit_types_pie(client, teacher_token):
    resp = client.get("/workspace/dashboard/submit-types", headers=auth(teacher_token))
    assert resp.status_code == 200
    slices = resp.json()
    assert len(slices) == 5  # 图文/视频/音频/交互/AI
    assert all(item["value"] > 0 for item in slices)


def test_quality_bars_order(client, teacher_token):
    resp = client.get("/workspace/dashboard/quality", headers=auth(teacher_token))
    assert resp.status_code == 200
    slices = resp.json()
    assert [item["name"] for item in slices] == ["优秀", "良好", "合格", "待提升"]
    assert all(item["value"] >= 0 for item in slices)


def test_learning_profile_snapshot_and_event_fallback(client, teacher_token):
    student = User.objects.get(username="demo_student_01")
    snap_resp = client.get(
        f"/workspace/dashboard/learning-profile?studentId={student.id}", headers=auth(teacher_token)
    )
    assert snap_resp.status_code == 200
    profile = snap_resp.json()
    assert profile["source"] == "snapshot"
    assert profile["totalEvents"] > 0
    assert sum((profile["viewRatio"], profile["askRatio"],
                profile["submitRatio"], profile["interactRatio"])) == 100

    # 13 名之后无用户快照 → 行为流兜底，四档占比同样收敛到 100
    fallback_student = User.objects.get(username="demo_student_13")
    fb = client.get(
        f"/workspace/dashboard/learning-profile?studentId={fallback_student.id}",
        headers=auth(teacher_token),
    ).json()
    assert fb["source"] == "events" and fb["totalEvents"] > 0
    assert sum((fb["viewRatio"], fb["askRatio"], fb["submitRatio"], fb["interactRatio"])) == 100

    assert client.get(
        "/workspace/dashboard/learning-profile?studentId=999999", headers=auth(teacher_token)
    ).status_code == 404


def test_classes_and_students(client, teacher_token):
    resp = client.get("/workspace/classes", headers=auth(teacher_token))
    assert resp.status_code == 200
    classes = resp.json()
    assert len(classes) == 3
    assert all(clazz["studentCount"] == 10 for clazz in classes)

    students = client.get(
        f"/workspace/classes/{classes[0]['id']}/students", headers=auth(teacher_token)
    ).json()
    assert len(students) == 10
    assert students[0]["eventCount"] > 0 and "workCount" in students[0]

    assert client.get("/workspace/classes/999999/students",
                      headers=auth(teacher_token)).status_code == 404


def test_watchlist_crud_and_guardrails(client, teacher_token):
    # 种子名单 4 行，未解除排在前面
    existing = client.get("/workspace/watchlist", headers=auth(teacher_token)).json()
    assert len(existing) == 4 and existing[0]["isResolved"] is False

    target = User.objects.get(username="demo_student_20")
    created = client.post(
        "/workspace/watchlist",
        json={"studentId": target.id, "level": "warning", "reason": "看板测试：关注投稿节奏"},
        headers=auth(teacher_token),
    )
    assert created.status_code == 200 and created.json()["level"] == "warning"

    # 同一教师重复关注 409
    dup = client.post(
        "/workspace/watchlist",
        json={"studentId": target.id, "level": "info", "reason": "再来一次"},
        headers=auth(teacher_token),
    )
    assert dup.status_code == 409 and dup.json()["code"] == "watchlist_duplicate"

    # 非法级别 422
    bad_level = client.post(
        "/workspace/watchlist",
        json={"studentId": User.objects.get(username="demo_student_21").id, "level": "nope", "reason": "x"},
        headers=auth(teacher_token),
    )
    assert bad_level.status_code == 422 and bad_level.json()["code"] == "invalid_watch_level"

    # 解除
    watch_id = created.json()["id"]
    resolved = client.post(f"/workspace/watchlist/{watch_id}/resolve", headers=auth(teacher_token))
    assert resolved.status_code == 200 and resolved.json()["isResolved"] is True
    assert StudentWatchlist.objects.get(id=watch_id).is_resolved is True
