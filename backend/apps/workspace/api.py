"""教师工作台接口：审核闭环、认领审批、评论审核、待办摘要。

权限：Router 级 TeacherAuth，教师/管理员可访问，学生 403、匿名 401。
审核动作三写——ReviewTask 状态翻转、ReviewLog 留痕、提交人站内通知；
关键动作同步 AuditLog，条目/作品状态机随审核结果联动。
"""

from __future__ import annotations

from django.db import transaction
from django.utils import timezone
from ninja import Router

from apps.accounts.models import AuditLog, Class, User
from apps.accounts.services import notify
from apps.common.api_errors import ApiError, conflict, not_found
from apps.common.api_schemas import PageResult, iso, paginate
from apps.common.api_security import TeacherAuth
from apps.common.choices import (
    ClaimStatus,
    CommentStatus,
    EntryStatus,
    ReviewTargetType,
    ReviewTaskStatus,
)
from apps.entries.models import Claim, Entry
from apps.interaction.models import Comment
from apps.reviews.models import ReviewLog, ReviewTask
from apps.works.models import Work
from apps.workspace.schemas import (
    BatchApproveIn,
    BatchResultOut,
    ClaimModerationOut,
    DashboardSummaryOut,
    FeatureOut,
    ModerationCommentOut,
    RejectIn,
    ReviewActionIn,
    ReviewTaskDetailOut,
    ReviewTaskOut,
)

router = Router(tags=["教师工作台"], auth=TeacherAuth())

ACTIONABLE_STATUSES = (ReviewTaskStatus.PENDING, ReviewTaskStatus.CHANGES_REQUESTED)
VISIBLE_ENTRY = (EntryStatus.PUBLISHED, EntryStatus.FEATURED)
VISIBLE_WORK = (EntryStatus.PUBLISHED, EntryStatus.FEATURED)


# ---------- 内部辅助 ----------
def _resolve_target(task: ReviewTask):
    """按多态 target_type 取审核对象；对象被硬删时返回 None。"""
    if task.target_type == ReviewTargetType.ENTRY:
        return Entry.objects.filter(id=task.target_id).first()
    return Work.objects.filter(id=task.target_id).first()


def _person_name(user: User | None) -> str:
    if user is None:
        return "历史投稿"
    return user.display_name or user.username


def _review_task_out(task: ReviewTask) -> dict:
    target = _resolve_target(task)
    return {
        "id": task.id,
        "targetType": task.target_type,
        "targetId": task.target_id,
        "targetTitle": target.title if target else "（对象已删除）",
        "targetSummary": target.summary if target else "",
        "targetStatus": target.status if target else "deleted",
        "submittedByName": _person_name(task.submitted_by),
        "reason": task.reason,
        "status": task.status,
        "createdAt": iso(task.created_at),
        "handledAt": iso(task.handled_at),
    }


def _review_log_out(log: ReviewLog) -> dict:
    return {
        "id": log.id,
        "action": log.action,
        "comment": log.comment,
        "reviewerName": _person_name(log.reviewer),
        "createdAt": iso(log.created_at),
    }


def _detail_out(task: ReviewTask) -> dict:
    data = _review_task_out(task)
    data["logs"] = [_review_log_out(log) for log in task.logs.all()]
    return data


def _audit(actor: User, action: str, target_type: str, target_id: int, detail: dict) -> None:
    AuditLog.objects.create(
        actor=actor, action=action, target_type=target_type, target_id=str(target_id), detail=detail
    )


def _apply_review(task: ReviewTask, reviewer: User, result: str, action: str, comment: str) -> ReviewTask:
    """审核状态机：pending/changes_requested 才可处理，结果联动对象状态与通知。"""
    if task.status not in ACTIONABLE_STATUSES:
        raise conflict("该审核任务已处理，请勿重复操作", "review_already_handled")
    target = _resolve_target(task)
    if target is None:
        raise not_found("审核对象不存在或已删除", "review_target_missing")

    with transaction.atomic():
        task.status = result
        task.handled_at = timezone.now()
        task.assigned_to = reviewer
        task.save(update_fields=["status", "handled_at", "assigned_to", "updated_at"])
        ReviewLog.objects.create(task=task, reviewer=reviewer, action=action, comment=comment)

        if result == ReviewTaskStatus.APPROVED:
            target.status = EntryStatus.PUBLISHED
            target.save(update_fields=["status", "updated_at"])
            title = f"你的投稿《{target.title}》已通过审核"
        elif result == ReviewTaskStatus.REJECTED:
            target.status = EntryStatus.REJECTED
            target.save(update_fields=["status", "updated_at"])
            title = f"你的投稿《{target.title}》未通过审核"
        else:
            # 需修改：对象保持待审核，仅流转审核单并附修改意见
            title = f"投稿《{target.title}》需要修改后重新提交"

        link = f"/entries/{target.id}" if isinstance(target, Entry) else "/account"
        notify(task.submitted_by, category="review", title=title, content=comment, link=link)
        _audit(
            reviewer,
            f"review_{action}",
            task.target_type,
            task.target_id,
            {"taskId": task.id, "result": result, "comment": comment},
        )
    return task


# ---------- 待办摘要 ----------
@router.get("/workspace/summary", response=DashboardSummaryOut, summary="工作台待办与规模摘要")
def workspace_summary(request):
    return {
        "pendingReviews": ReviewTask.objects.filter(status=ReviewTaskStatus.PENDING).count(),
        "pendingClaims": Claim.objects.filter(status=ClaimStatus.PENDING).count(),
        "pendingComments": Comment.objects.filter(status=CommentStatus.PENDING).count(),
        "students": User.objects.filter(role="student").count(),
        "classes": Class.objects.count(),
        "visibleEntries": Entry.objects.filter(status__in=VISIBLE_ENTRY, deleted_at__isnull=True).count(),
        "visibleWorks": Work.objects.filter(status__in=VISIBLE_WORK, deleted_at__isnull=True).count(),
    }


# ---------- 审核队列 ----------
@router.get("/workspace/review/tasks", response=PageResult[ReviewTaskOut], summary="审核任务队列（可按类型/状态筛选）")
def review_tasks(request, page: int = 1, pageSize: int = 10, targetType: str | None = None,
                 status: str | None = None):
    qs = ReviewTask.objects.select_related("submitted_by").order_by("-created_at")
    if targetType:
        qs = qs.filter(target_type=targetType)
    if status:
        qs = qs.filter(status=status)
    return paginate(qs, page, pageSize, _review_task_out)


@router.get("/workspace/review/tasks/{task_id}", response=ReviewTaskDetailOut, summary="审核任务详情（含审核日志）")
def review_task_detail(request, task_id: int):
    task = ReviewTask.objects.filter(id=task_id).first()
    if task is None:
        raise not_found("审核任务不存在", "review_task_not_found")
    return _detail_out(task)


@router.post("/workspace/review/tasks/{task_id}/approve", response=ReviewTaskDetailOut, summary="审核通过")
def approve_task(request, task_id: int, payload: ReviewActionIn):
    task = ReviewTask.objects.filter(id=task_id).first()
    if task is None:
        raise not_found("审核任务不存在", "review_task_not_found")
    task = _apply_review(task, request.auth, ReviewTaskStatus.APPROVED, "approve", payload.comment.strip())
    return _detail_out(task)


@router.post("/workspace/review/tasks/{task_id}/reject", response=ReviewTaskDetailOut, summary="审核驳回")
def reject_task(request, task_id: int, payload: RejectIn):
    task = ReviewTask.objects.filter(id=task_id).first()
    if task is None:
        raise not_found("审核任务不存在", "review_task_not_found")
    if not payload.reason.strip():
        raise ApiError(422, "驳回必须填写原因", "reject_reason_required")
    task = _apply_review(task, request.auth, ReviewTaskStatus.REJECTED, "reject", payload.reason.strip())
    return _detail_out(task)


@router.post("/workspace/review/tasks/{task_id}/changes", response=ReviewTaskDetailOut, summary="退回修改")
def request_changes(request, task_id: int, payload: RejectIn):
    task = ReviewTask.objects.filter(id=task_id).first()
    if task is None:
        raise not_found("审核任务不存在", "review_task_not_found")
    if not payload.reason.strip():
        raise ApiError(422, "退回修改必须填写意见", "changes_reason_required")
    task = _apply_review(
        task, request.auth, ReviewTaskStatus.CHANGES_REQUESTED, "changes_requested", payload.reason.strip()
    )
    return _detail_out(task)


@router.post("/workspace/review/batch-approve", response=BatchResultOut, summary="批量通过（自动跳过已处理/失效任务）")
def batch_approve(request, payload: BatchApproveIn):
    processed, skipped = 0, []
    for task_id in payload.ids:
        task = ReviewTask.objects.filter(id=task_id).first()
        if task is None or task.status not in ACTIONABLE_STATUSES or _resolve_target(task) is None:
            skipped.append(task_id)
            continue
        _apply_review(task, request.auth, ReviewTaskStatus.APPROVED, "approve", payload.comment.strip())
        processed += 1
    return {"processed": processed, "skipped": skipped}


# ---------- 精选 ----------
@router.post("/workspace/entries/{entry_id}/feature", response=FeatureOut, summary="条目精选/取消精选")
def feature_entry(request, entry_id: int, featured: bool = True):
    entry = Entry.objects.filter(id=entry_id, deleted_at__isnull=True).first()
    if entry is None:
        raise not_found("条目不存在", "entry_not_found")
    if featured:
        if entry.status != EntryStatus.PUBLISHED:
            raise conflict("仅已发布条目可设为精选", "entry_not_featureable")
        entry.status = EntryStatus.FEATURED
    else:
        if entry.status != EntryStatus.FEATURED:
            raise conflict("该条目当前不是精选状态", "entry_not_featured")
        entry.status = EntryStatus.PUBLISHED
    entry.save(update_fields=["status", "updated_at"])
    _audit(request.auth, "feature_entry" if featured else "unfeature_entry", "entry", entry.id,
           {"featured": featured})
    notify(entry.author, "review",
           f"条目《{entry.title}》已被设为精选" if featured else f"条目《{entry.title}》已取消精选",
           link=f"/entries/{entry.id}")
    return {"id": entry.id, "featured": featured, "status": entry.status}


@router.post("/workspace/works/{work_id}/feature", response=FeatureOut, summary="作品精选/取消精选")
def feature_work(request, work_id: int, featured: bool = True):
    work = Work.objects.filter(id=work_id, deleted_at__isnull=True).first()
    if work is None:
        raise not_found("作品不存在", "work_not_found")
    if work.status not in VISIBLE_WORK:
        raise conflict("仅已发布作品可设为精选", "work_not_featureable")
    work.featured = featured
    # 作品的 featured 标记与状态保持同口径，前台列表两处筛选都能命中
    work.status = EntryStatus.FEATURED if featured else EntryStatus.PUBLISHED
    work.save(update_fields=["featured", "status", "updated_at"])
    _audit(request.auth, "feature_work" if featured else "unfeature_work", "work", work.id,
           {"featured": featured})
    notify(work.author, "review",
           f"作品《{work.title}》已被设为精选" if featured else f"作品《{work.title}》已取消精选",
           link="/works")
    return {"id": work.id, "featured": featured, "status": work.status}


# ---------- 认领审批 ----------
def _claim_out(claim: Claim) -> dict:
    return {
        "id": claim.id,
        "entryId": claim.entry_id,
        "entryTitle": claim.entry.title,
        "claimantName": claim.claimant_name,
        "reason": claim.reason,
        "status": claim.status,
        "createdAt": iso(claim.created_at),
        "handledAt": iso(claim.handled_at),
    }


@router.get("/workspace/claims", response=list[ClaimModerationOut], summary="续写认领审批列表")
def workspace_claims(request, status: str | None = None):
    qs = Claim.objects.select_related("entry", "claimant").order_by("-created_at")
    if status:
        qs = qs.filter(status=status)
    return [_claim_out(c) for c in qs]


def _handle_claim(claim_id: int, reviewer: User, result: str, comment: str) -> dict:
    claim = Claim.objects.select_related("entry").filter(id=claim_id).first()
    if claim is None:
        raise not_found("认领申请不存在", "claim_not_found")
    if claim.status != ClaimStatus.PENDING:
        raise conflict("该认领申请已处理", "claim_already_handled")
    with transaction.atomic():
        claim.status = result
        claim.handled_at = timezone.now()
        claim.save(update_fields=["status", "handled_at", "updated_at"])
        _audit(reviewer, f"claim_{result}", "claim", claim.id, {"comment": comment})
    passed = result == ClaimStatus.APPROVED
    notify(
        claim.claimant,
        category="claim",
        title=f"认领申请已{'通过' if passed else '驳回'}：{claim.entry.title}",
        content=comment,
        link=f"/entries/{claim.entry_id}",
    )
    return _claim_out(claim)


@router.post("/workspace/claims/{claim_id}/approve", response=ClaimModerationOut, summary="通过认领")
def approve_claim(request, claim_id: int, payload: ReviewActionIn):
    return _handle_claim(claim_id, request.auth, ClaimStatus.APPROVED, payload.comment.strip())


@router.post("/workspace/claims/{claim_id}/reject", response=ClaimModerationOut, summary="驳回复核认领")
def reject_claim(request, claim_id: int, payload: RejectIn):
    if not payload.reason.strip():
        raise ApiError(422, "驳回必须填写原因", "reject_reason_required")
    return _handle_claim(claim_id, request.auth, ClaimStatus.REJECTED, payload.reason.strip())


# ---------- 评论审核 ----------
def _moderation_comment_out(comment: Comment) -> dict:
    return {
        "id": comment.id,
        "entryId": comment.entry_id,
        "entryTitle": comment.entry.title,
        "authorName": comment.author_name or (comment.user.display_name if comment.user else "匿名用户"),
        "type": comment.type,
        "content": comment.content,
        "status": comment.status,
        "createdAt": iso(comment.created_at),
    }


@router.get("/workspace/comments", response=list[ModerationCommentOut], summary="评论审核队列（默认待审核）")
def workspace_comments(request, status: str = CommentStatus.PENDING):
    qs = Comment.objects.select_related("entry", "user").order_by("-created_at")
    if status != "all":
        qs = qs.filter(status=status)
    return [_moderation_comment_out(c) for c in qs[:200]]


def _set_comment_status(comment_id: int, reviewer: User, new_status: str, note: str) -> dict:
    comment = Comment.objects.select_related("entry").filter(id=comment_id).first()
    if comment is None:
        raise not_found("评论不存在", "comment_not_found")
    if comment.status == new_status:
        raise conflict("评论已是目标状态，无需重复操作", "comment_status_redundant")
    with transaction.atomic():
        comment.status = new_status
        comment.save(update_fields=["status", "updated_at"])
        comment.entry.comment_count = comment.entry.comments.filter(status=CommentStatus.VISIBLE).count()
        comment.entry.save(update_fields=["comment_count", "updated_at"])
        _audit(reviewer, f"comment_{new_status}", "comment", comment.id, {"note": note})
    if new_status == CommentStatus.HIDDEN:
        notify(comment.user, "comment", "你的评论已被教师隐藏", content=note,
               link=f"/entries/{comment.entry_id}")
    return _moderation_comment_out(comment)


@router.post("/workspace/comments/{comment_id}/approve", response=ModerationCommentOut, summary="评论通过（可见）")
def approve_comment(request, comment_id: int):
    return _set_comment_status(comment_id, request.auth, CommentStatus.VISIBLE, "审核通过")


@router.post("/workspace/comments/{comment_id}/hide", response=ModerationCommentOut, summary="隐藏评论")
def hide_comment(request, comment_id: int, payload: RejectIn):
    return _set_comment_status(comment_id, request.auth, CommentStatus.HIDDEN, payload.reason.strip())
