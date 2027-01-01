"""教师工作台 Ninja schema，camelCase 与前端契约同构。"""

from __future__ import annotations

from ninja import Schema


class ReviewActionIn(Schema):
    comment: str = ""


class RejectIn(Schema):
    reason: str


class BatchApproveIn(Schema):
    ids: list[int]
    comment: str = ""


class BatchResultOut(Schema):
    processed: int
    skipped: list[int]


class ReviewLogOut(Schema):
    id: int
    action: str
    comment: str
    reviewerName: str
    createdAt: str


class ReviewTaskOut(Schema):
    id: int
    targetType: str
    targetId: int
    targetTitle: str
    targetSummary: str
    targetStatus: str
    submittedByName: str
    reason: str
    status: str
    createdAt: str
    handledAt: str | None = None


class ReviewTaskDetailOut(ReviewTaskOut):
    logs: list[ReviewLogOut]


class FeatureOut(Schema):
    id: int
    featured: bool
    status: str


class ClaimModerationOut(Schema):
    id: int
    entryId: int
    entryTitle: str
    claimantName: str
    reason: str
    status: str
    createdAt: str
    handledAt: str | None = None


class ModerationCommentOut(Schema):
    id: int
    entryId: int
    entryTitle: str
    authorName: str
    type: str
    content: str
    status: str
    createdAt: str


class ClassOut(Schema):
    id: int
    name: str
    school: str
    teacherName: str
    studentCount: int
    inviteCode: str | None = None


class ClassCreateIn(Schema):
    name: str
    school: str | None = None


class ClassCreatedOut(Schema):
    id: int
    name: str
    school: str
    inviteCode: str
    createdAt: str


class StudentBriefOut(Schema):
    id: int
    username: str
    displayName: str
    className: str
    eventCount: int
    workCount: int


class WatchlistOut(Schema):
    id: int
    studentId: int
    studentName: str
    className: str
    level: str
    reason: str
    isResolved: bool
    createdAt: str


class WatchlistCreateIn(Schema):
    studentId: int
    level: str = "info"
    reason: str


class DashboardSummaryOut(Schema):
    pendingReviews: int
    pendingClaims: int
    pendingComments: int
    students: int
    classes: int
    visibleEntries: int
    visibleWorks: int


class UsagePoint(Schema):
    date: str
    activeUsers: int
    views: int
    asks: int
    searches: int


class WordTerm(Schema):
    name: str
    value: int


class DifficultTopic(Schema):
    topic: str
    heat: int


class LearningProfileOut(Schema):
    studentId: int
    studentName: str
    source: str
    viewRatio: int
    askRatio: int
    submitRatio: int
    interactRatio: int
    totalEvents: int


class WorkConvertIn(Schema):
    """作品沉淀为条目：教师补选文化分类与行政区（作品本身无这两类信息）。"""

    categoryKey: str
    adcode: int


class WorkConvertOut(Schema):
    id: int
    entryId: int
    entryTitle: str
