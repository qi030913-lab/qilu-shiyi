"""学生作品投稿闭环：POST /works 落待审 → 教师审核通过/驳回联动作品状态。"""

import pytest

from apps.common.choices import EntryStatus, ReviewTargetType
from apps.reviews.models import ReviewTask
from apps.works.models import Work

pytestmark = pytest.mark.django_db


def auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def submit_work(client, token: str, title: str, work_type: str = "image_text") -> int:
    resp = client.post(
        "/works",
        json={
            "title": title,
            "workType": work_type,
            "summary": "作品投稿闭环测试摘要",
            "content": "创作说明正文",
            "sourceCourse": "研学实践周",
        },
        headers=auth(token),
    )
    assert resp.status_code == 200
    return resp.json()["id"]


def test_work_submission_creates_pending_and_review_task(client, student_token):
    work_id = submit_work(client, student_token, "闭环测试-花饽饽食谱")
    work = Work.objects.get(id=work_id)
    assert work.status == EntryStatus.PENDING
    assert work.author.username == "demo_student_01"
    task = ReviewTask.objects.get(target_type=ReviewTargetType.WORK, target_id=work_id)
    assert task.status == "pending"
    # 待审作品不进公开成果页
    public = client.get("/works").json()
    assert all(item["id"] != work_id for item in public["items"])
    # 本人「我的作品」可见且带状态
    mine = client.get("/users/me/works", headers=auth(student_token)).json()
    row = next(item for item in mine["items"] if item["id"] == work_id)
    assert row["status"] == "pending"


def test_work_approve_closure(client, student_token, teacher_token):
    work_id = submit_work(client, student_token, "闭环测试-通过作品")
    task = ReviewTask.objects.get(target_type=ReviewTargetType.WORK, target_id=work_id)
    resp = client.post(
        f"/workspace/review/tasks/{task.id}/approve",
        json={"comment": "作品完整，同意展示"},
        headers=auth(teacher_token),
    )
    assert resp.status_code == 200
    assert Work.objects.get(id=work_id).status == EntryStatus.PUBLISHED


def test_work_reject_closure(client, student_token, teacher_token):
    work_id = submit_work(client, student_token, "闭环测试-驳回作品")
    task = ReviewTask.objects.get(target_type=ReviewTargetType.WORK, target_id=work_id)
    resp = client.post(
        f"/workspace/review/tasks/{task.id}/reject",
        json={"reason": "素材不足"},
        headers=auth(teacher_token),
    )
    assert resp.status_code == 200
    assert Work.objects.get(id=work_id).status == EntryStatus.REJECTED


def test_work_create_guardrails(client, student_token):
    # 匿名 401
    assert client.post("/works", json={"title": "匿名作品", "workType": "image_text"}).status_code == 401
    # 未知类型 422
    bad = client.post(
        "/works",
        json={"title": "类型非法", "workType": "sculpture"},
        headers=auth(student_token),
    )
    assert bad.status_code == 422 and bad.json()["code"] == "unknown_work_type"
    # 标题过短 422（schema min_length）
    short = client.post(
        "/works", json={"title": "x", "workType": "image_text"}, headers=auth(student_token)
    )
    assert short.status_code == 422
    # 学生不能审核自己的作品
    work_id = submit_work(client, student_token, "闭环测试-越权审核")
    task = ReviewTask.objects.get(target_type=ReviewTargetType.WORK, target_id=work_id)
    forbid = client.post(
        f"/workspace/review/tasks/{task.id}/approve", json={"comment": "自审"}, headers=auth(student_token)
    )
    assert forbid.status_code == 403