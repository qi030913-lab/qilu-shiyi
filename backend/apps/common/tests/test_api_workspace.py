"""教师工作台：角色矩阵 + 审核闭环（投稿→通过/驳回/退回/批量/精选）+ 认领与评论审核。"""

import pytest

from apps.accounts.models import Notification
from apps.common.choices import ClaimStatus, CommentStatus, EntryStatus
from apps.entries.models import Claim, Entry
from apps.interaction.models import Comment
from apps.reviews.models import ReviewLog, ReviewTask
from apps.works.models import Work

pytestmark = pytest.mark.django_db


def auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def submit_entry(client, token: str, title: str) -> int:
    """学生投稿，返回新建条目 id。"""
    region = Entry.objects.values_list("region_id", flat=True).first()
    resp = client.post(
        "/entries",
        json={
            "title": title,
            "categoryKey": "legend",
            "adcode": region,
            "regionName": "测试地区",
            "summary": "工作台测试摘要",
            "content": "工作台测试正文",
            "tags": ["闭环测试"],
            "reason": "请老师审核",
        },
        headers=auth(token),
    )
    assert resp.status_code == 200
    return resp.json()["id"]


# ---------- 角色矩阵 ----------
def test_workspace_requires_teacher(client, student_token, teacher_token):
    assert client.get("/workspace/summary").status_code == 401
    assert client.get("/workspace/summary", headers=auth(student_token)).status_code == 403
    ok = client.get("/workspace/summary", headers=auth(teacher_token))
    assert ok.status_code == 200
    body = ok.json()
    assert {"pendingReviews", "pendingClaims", "pendingComments", "students", "visibleEntries"} <= set(body)

    # 写操作同样在路由级拦截
    assert client.post("/workspace/review/batch-approve", json={"ids": []}).status_code == 401
    assert (
        client.post(
            "/workspace/review/batch-approve", json={"ids": []}, headers=auth(student_token)
        ).status_code
        == 403
    )


# ---------- 审核队列 ----------
def test_review_queue_filters_and_seed_work_tasks(client, teacher_token):
    # seed_demo 为待审作品建了 work 类型审核单
    resp = client.get("/workspace/review/tasks?targetType=work&status=pending", headers=auth(teacher_token))
    assert resp.status_code == 200
    body = resp.json()
    assert body["total"] >= 1
    assert all(item["targetType"] == "work" and item["status"] == "pending" for item in body["items"])
    task_id = body["items"][0]["id"]
    detail = client.get(f"/workspace/review/tasks/{task_id}", headers=auth(teacher_token)).json()
    assert detail["targetTitle"] and detail["submittedByName"]

    assert client.get("/workspace/review/tasks/999999", headers=auth(teacher_token)).status_code == 404


# ---------- 投稿→通过 闭环 ----------
def test_entry_submission_approve_closure(client, student_token, teacher_token):
    entry_id = submit_entry(client, student_token, "闭环测试-通过条目")
    task = ReviewTask.objects.get(target_type="entry", target_id=entry_id)
    assert task.status == "pending"

    resp = client.post(
        f"/workspace/review/tasks/{task.id}/approve",
        json={"comment": "材料完整，同意发布"},
        headers=auth(teacher_token),
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "approved" and body["handledAt"]
    assert body["logs"][0]["action"] == "approve"

    entry = Entry.objects.get(id=entry_id)
    # 新流程：审核通过条目进 approved（不进条目库），同步生成作品展示在学生成果页
    assert entry.status == EntryStatus.APPROVED
    work = Work.objects.filter(entry=entry).first()
    assert work is not None and work.status == EntryStatus.PUBLISHED
    task.refresh_from_db()
    assert task.status == "approved" and task.handled_at is not None
    assert ReviewLog.objects.filter(task=task, action="approve").exists()
    # 提交人收到站内通知
    assert Notification.objects.filter(category="review", title__contains="已通过审核").exists()

    # 重复处理 409
    dup = client.post(
        f"/workspace/review/tasks/{task.id}/approve", json={"comment": "再点一次"}, headers=auth(teacher_token)
    )
    assert dup.status_code == 409 and dup.json()["code"] == "review_already_handled"


# ---------- 收录为条目闭环：approved 条目由教师手动发布进条目库 ----------
def test_publish_work_entry_closure(client, student_token, teacher_token):
    entry_id = submit_entry(client, student_token, "闭环测试-收录为条目")
    task = ReviewTask.objects.get(target_type="entry", target_id=entry_id)
    ok = client.post(
        f"/workspace/review/tasks/{task.id}/approve",
        json={"comment": "通过"},
        headers=auth(teacher_token),
    )
    assert ok.status_code == 200
    entry = Entry.objects.get(id=entry_id)
    assert entry.status == EntryStatus.APPROVED

    work = Work.objects.get(entry_id=entry_id)
    resp = client.post(f"/workspace/works/{work.id}/publish-entry", headers=auth(teacher_token))
    assert resp.status_code == 200
    body = resp.json()
    assert body["entryId"] == entry_id and body["entryTitle"] == entry.title
    entry.refresh_from_db()
    assert entry.status == EntryStatus.PUBLISHED
    # 收录后学生收到通知
    assert Notification.objects.filter(title__contains="已被收录为文化条目").exists()

    # 重复收录 409
    dup = client.post(f"/workspace/works/{work.id}/publish-entry", headers=auth(teacher_token))
    assert dup.status_code == 409 and dup.json()["code"] == "work_already_converted"


# ---------- 驳回闭环 ----------
def test_entry_submission_reject_closure(client, student_token, teacher_token):
    entry_id = submit_entry(client, student_token, "闭环测试-驳回条目")
    task = ReviewTask.objects.get(target_type="entry", target_id=entry_id)

    # 驳回必须填原因
    no_reason = client.post(
        f"/workspace/review/tasks/{task.id}/reject", json={"reason": "   "}, headers=auth(teacher_token)
    )
    assert no_reason.status_code == 422 and no_reason.json()["code"] == "reject_reason_required"

    resp = client.post(
        f"/workspace/review/tasks/{task.id}/reject",
        json={"reason": "出处不清，需补田野材料"},
        headers=auth(teacher_token),
    )
    assert resp.status_code == 200 and resp.json()["status"] == "rejected"
    assert Entry.objects.get(id=entry_id).status == EntryStatus.REJECTED
    assert Notification.objects.filter(category="review", title__contains="未通过审核").exists()


# ---------- 退回修改：对象保持待审核 ----------
def test_changes_requested_keeps_entry_pending(client, student_token, teacher_token):
    entry_id = submit_entry(client, student_token, "闭环测试-退回修改")
    task = ReviewTask.objects.get(target_type="entry", target_id=entry_id)

    resp = client.post(
        f"/workspace/review/tasks/{task.id}/changes",
        json={"reason": "摘要需要补充方言注音"},
        headers=auth(teacher_token),
    )
    assert resp.status_code == 200 and resp.json()["status"] == "changes_requested"
    assert Entry.objects.get(id=entry_id).status == EntryStatus.PENDING
    # 退回后仍可再次审核通过
    again = client.post(
        f"/workspace/review/tasks/{task.id}/approve", json={"comment": "修改到位"}, headers=auth(teacher_token)
    )
    assert again.status_code == 200 and again.json()["status"] == "approved"
    assert Entry.objects.get(id=entry_id).status == EntryStatus.APPROVED


# ---------- 批量通过 ----------
def test_batch_approve_skips_handled_and_missing(client, student_token, teacher_token):
    first = submit_entry(client, student_token, "批量测试-甲")
    second = submit_entry(client, student_token, "批量测试-乙")
    task_ids = list(
        ReviewTask.objects.filter(target_type="entry", target_id__in=[first, second]).values_list("id", flat=True)
    )

    resp = client.post(
        "/workspace/review/batch-approve",
        json={"ids": [*task_ids, 999999], "comment": "批量通过"},
        headers=auth(teacher_token),
    )
    assert resp.status_code == 200
    assert resp.json()["processed"] == 2 and resp.json()["skipped"] == [999999]
    assert Entry.objects.filter(id__in=[first, second], status=EntryStatus.APPROVED).count() == 2


# ---------- 精选 ----------
def test_feature_entry_and_work(client, teacher_token):
    entry = Entry.objects.filter(status=EntryStatus.PUBLISHED, deleted_at__isnull=True).first()
    on = client.post(f"/workspace/entries/{entry.id}/feature?featured=true", headers=auth(teacher_token))
    assert on.status_code == 200 and on.json()["featured"] is True
    entry.refresh_from_db()
    assert entry.status == EntryStatus.FEATURED

    off = client.post(f"/workspace/entries/{entry.id}/feature?featured=false", headers=auth(teacher_token))
    assert off.status_code == 200 and off.json()["status"] == EntryStatus.PUBLISHED

    # 待审核条目不可精选
    pending = Entry.objects.filter(status=EntryStatus.PENDING).first()
    if pending:
        bad = client.post(f"/workspace/entries/{pending.id}/feature?featured=true", headers=auth(teacher_token))
        assert bad.status_code == 409 and bad.json()["code"] == "entry_not_featureable"

    work = Work.objects.filter(status=EntryStatus.PUBLISHED, deleted_at__isnull=True).first()
    w_on = client.post(f"/workspace/works/{work.id}/feature?featured=true", headers=auth(teacher_token))
    assert w_on.status_code == 200 and w_on.json()["featured"] is True
    work.refresh_from_db()
    assert work.featured is True and work.status == EntryStatus.FEATURED


# ---------- 认领审批 ----------
def test_claim_moderation_closure(client, student_token, teacher_token):
    entry = Entry.objects.filter(status=EntryStatus.PUBLISHED).first()
    created = client.post(
        f"/entries/{entry.id}/claims",
        json={"reason": "希望参与该条目的田野续写工作"},
        headers=auth(student_token),
    )
    assert created.status_code == 200
    claim_id = created.json()["id"]

    listing = client.get("/workspace/claims?status=pending", headers=auth(teacher_token))
    assert listing.status_code == 200
    assert any(item["id"] == claim_id for item in listing.json())

    ok = client.post(
        f"/workspace/claims/{claim_id}/approve",
        json={"comment": "同意，请按时提交续写"},
        headers=auth(teacher_token),
    )
    assert ok.status_code == 200 and ok.json()["status"] == ClaimStatus.APPROVED and ok.json()["handledAt"]
    claim = Claim.objects.get(id=claim_id)
    assert claim.status == ClaimStatus.APPROVED and claim.handled_at is not None
    assert Notification.objects.filter(category="claim", title__contains="通过").exists()

    dup = client.post(
        f"/workspace/claims/{claim_id}/approve", json={"comment": "x"}, headers=auth(teacher_token)
    )
    assert dup.status_code == 409 and dup.json()["code"] == "claim_already_handled"


def test_claim_reject_requires_reason(client, student_token, teacher_token):
    entry = Entry.objects.filter(status=EntryStatus.PUBLISHED).first()
    claim_id = client.post(
        f"/entries/{entry.id}/claims", json={"reason": "再认领一条条目参与续写"}, headers=auth(student_token)
    ).json()["id"]

    bad = client.post(
        f"/workspace/claims/{claim_id}/reject", json={"reason": ""}, headers=auth(teacher_token)
    )
    assert bad.status_code == 422 and bad.json()["code"] == "reject_reason_required"

    ok = client.post(
        f"/workspace/claims/{claim_id}/reject",
        json={"reason": "同一条目已有在途续写"},
        headers=auth(teacher_token),
    )
    assert ok.status_code == 200 and ok.json()["status"] == ClaimStatus.REJECTED


# ---------- 评论审核 ----------
def test_comment_moderation_recounts(client, teacher_token):
    pending_comment = Comment.objects.filter(status=CommentStatus.PENDING).select_related("entry").first()
    assert pending_comment is not None  # seed_demo 约 10% 评论落待审
    entry = pending_comment.entry
    before = entry.comment_count

    ok = client.post(
        f"/workspace/comments/{pending_comment.id}/approve", headers=auth(teacher_token)
    )
    assert ok.status_code == 200 and ok.json()["status"] == CommentStatus.VISIBLE
    entry.refresh_from_db()
    assert entry.comment_count == before + 1

    hidden = client.post(
        f"/workspace/comments/{pending_comment.id}/hide",
        json={"reason": "内容与条目无关"},
        headers=auth(teacher_token),
    )
    assert hidden.status_code == 200 and hidden.json()["status"] == CommentStatus.HIDDEN
    entry.refresh_from_db()
    assert entry.comment_count == before
    assert Notification.objects.filter(category="comment", title__contains="隐藏").exists()

    # 重复隐藏 409
    dup = client.post(
        f"/workspace/comments/{pending_comment.id}/hide",
        json={"reason": "再隐藏一次"},
        headers=auth(teacher_token),
    )
    assert dup.status_code == 409 and dup.json()["code"] == "comment_status_redundant"


# ---------- 条目撤回 / 编辑 / 驳回重投 ----------
def test_entry_withdraw_to_draft(client, student_token):
    entry_id = submit_entry(client, student_token, "闭环测试-撤回条目")
    assert ReviewTask.objects.filter(target_type="entry", target_id=entry_id, status="pending").exists()
    resp = client.post(f"/entries/{entry_id}/withdraw", headers=auth(student_token))
    assert resp.status_code == 200 and resp.json()["status"] == "draft"
    assert Entry.objects.get(id=entry_id).status == EntryStatus.DRAFT
    # 待审单撤销，教师队列不再保留
    assert not ReviewTask.objects.filter(target_type="entry", target_id=entry_id, status="pending").exists()
    # 非待审撤回 409
    again = client.post(f"/entries/{entry_id}/withdraw", headers=auth(student_token))
    assert again.status_code == 409 and again.json()["code"] == "entry_not_pending"


def test_entry_edit_rejected_resubmits(client, student_token, teacher_token):
    entry_id = submit_entry(client, student_token, "闭环测试-驳回重投")
    task = ReviewTask.objects.get(target_type="entry", target_id=entry_id)
    client.post(f"/workspace/review/tasks/{task.id}/reject", json={"reason": "材料不足"}, headers=auth(teacher_token))
    assert Entry.objects.get(id=entry_id).status == EntryStatus.REJECTED

    resp = client.patch(
        f"/entries/{entry_id}",
        json={"title": "闭环测试-驳回重投（修订）", "summary": "补充后的完整摘要内容", "content": "补充后的田野记录正文内容，包含更详细的调查过程与参考文献说明。"},
        headers=auth(student_token),
    )
    assert resp.status_code == 200 and resp.json()["status"] == "pending"
    entry = Entry.objects.get(id=entry_id)
    assert entry.status == EntryStatus.PENDING and entry.title.endswith("（修订）")
    # 重投生成新的待审单
    assert ReviewTask.objects.filter(target_type="entry", target_id=entry_id, status="pending").exists()


def test_entry_edit_guardrails(client, student_token, teacher_token):
    entry_id = submit_entry(client, student_token, "闭环测试-编辑越权")
    # 他人（教师）编辑本人条目 403（教师治理走控制台）
    forbid = client.patch(f"/entries/{entry_id}", json={"title": "他人篡改标题"}, headers=auth(teacher_token))
    assert forbid.status_code == 403
    # 已发布条目不可自助编辑 409
    task = ReviewTask.objects.get(target_type="entry", target_id=entry_id)
    client.post(f"/workspace/review/tasks/{task.id}/approve", json={"comment": "通过"}, headers=auth(teacher_token))
    published = client.patch(f"/entries/{entry_id}", json={"title": "发布后改标题"}, headers=auth(student_token))
    assert published.status_code == 409 and published.json()["code"] == "entry_not_editable"
