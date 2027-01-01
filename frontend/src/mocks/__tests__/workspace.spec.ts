import { beforeEach, describe, expect, it } from 'vitest'
import { mockRequest } from '@/mocks'
import { mockEntries } from '@/mocks/data/entries'
import { mockWorks } from '@/mocks/data/works'
import {
  mockClaims,
  mockModerationComments,
  mockReviewTasks,
  mockWatchlist,
} from '@/mocks/data/workspace'
import type {
  BatchResult,
  ClaimModeration,
  ClassInfo,
  DashboardSummary,
  FeatureResult,
  LearningProfile,
  ModerationComment,
  PageResult,
  ReviewTask,
  ReviewTaskDetail,
  StudentBrief,
  UsagePoint,
  WatchlistItem,
} from '@/types'

// 模块级可变池：每个用例前恢复到种子状态，避免用例间状态污染
const snapshot = {
  reviewTasks: JSON.parse(JSON.stringify(mockReviewTasks)) as typeof mockReviewTasks,
  claims: JSON.parse(JSON.stringify(mockClaims)) as typeof mockClaims,
  comments: JSON.parse(JSON.stringify(mockModerationComments)) as typeof mockModerationComments,
  watchlist: JSON.parse(JSON.stringify(mockWatchlist)) as typeof mockWatchlist,
  entryStatus: new Map(mockEntries.map((e) => [e.id, e.status])),
  workFeatured: new Map(mockWorks.map((w) => [w.id, w.featured])),
}

function restorePool<T>(pool: T[], seed: T[]): void {
  pool.splice(0, pool.length, ...JSON.parse(JSON.stringify(seed)))
}

beforeEach(() => {
  restorePool(mockReviewTasks, snapshot.reviewTasks)
  restorePool(mockClaims, snapshot.claims)
  restorePool(mockModerationComments, snapshot.comments)
  restorePool(mockWatchlist, snapshot.watchlist)
  mockEntries.forEach((e) => {
    e.status = snapshot.entryStatus.get(e.id)!
  })
  mockWorks.forEach((w) => {
    w.featured = snapshot.workFeatured.get(w.id)!
  })
})

async function expectError(call: Promise<unknown>, status: number, code: string): Promise<void> {
  await expect(call).rejects.toMatchObject({ status, code })
}

describe('工作台 mock：待办摘要与审核队列', () => {
  it('摘要从各池实时计数', async () => {
    const summary = await mockRequest<DashboardSummary>('/workspace/summary')
    expect(summary).toMatchObject({
      pendingReviews: 4,
      pendingClaims: 2,
      pendingComments: 3,
      students: 15,
      classes: 3,
      visibleEntries: 14,
      visibleWorks: 12,
    })
  })

  it('审核队列分页、筛选且列表出口不带日志', async () => {
    const pending = await mockRequest<PageResult<ReviewTask>>(
      '/workspace/review/tasks?status=pending',
    )
    expect(pending.total).toBe(4)
    expect(pending.items.every((t) => t.status === 'pending')).toBe(true)
    expect('logs' in pending.items[0]).toBe(false)

    const works = await mockRequest<PageResult<ReviewTask>>(
      '/workspace/review/tasks?targetType=work',
    )
    expect(works.total).toBe(2)
    expect(works.items.every((t) => t.targetType === 'work')).toBe(true)

    const paged = await mockRequest<PageResult<ReviewTask>>(
      '/workspace/review/tasks?page=1&pageSize=3',
    )
    expect(paged.items).toHaveLength(3)
    expect(paged.total).toBe(7)
  })

  it('详情含审核日志，未知任务 404', async () => {
    const detail = await mockRequest<ReviewTaskDetail>('/workspace/review/tasks/6104')
    expect(detail.logs).toHaveLength(1)
    expect(detail.logs[0].action).toBe('changes_requested')
    await expectError(mockRequest('/workspace/review/tasks/999999'), 404, 'review_task_not_found')
  })

  it('通过审核：状态翻转、条目联动待收录、日志留痕、摘要待办减一', async () => {
    const detail = await mockRequest<ReviewTaskDetail>(
      '/workspace/review/tasks/6101/approve',
      { method: 'POST', body: { comment: '资料完整，同意发布' } },
    )
    expect(detail.status).toBe('approved')
    // 与后端流程同口径：条目审核通过进 approved（待教师手动收录为条目）
    expect(detail.targetStatus).toBe('approved')
    expect(detail.handledAt).not.toBeNull()
    expect(detail.logs.at(-1)?.action).toBe('approve')

    const summary = await mockRequest<DashboardSummary>('/workspace/summary')
    expect(summary.pendingReviews).toBe(3)
  })

  it('驳回：空原因 422，重复处理 409', async () => {
    await expectError(
      mockRequest('/workspace/review/tasks/6101/reject', {
        method: 'POST',
        body: { reason: '   ' },
      }),
      422,
      'reject_reason_required',
    )
    const detail = await mockRequest<ReviewTaskDetail>('/workspace/review/tasks/6101/reject', {
      method: 'POST',
      body: { reason: '素材来源不明' },
    })
    expect(detail.status).toBe('rejected')
    expect(detail.targetStatus).toBe('rejected')
    await expectError(
      mockRequest('/workspace/review/tasks/6101/approve', { method: 'POST', body: {} }),
      409,
      'review_already_handled',
    )
  })

  it('退回修改：空意见 422；changes_requested 仍可再次通过', async () => {
    await expectError(
      mockRequest('/workspace/review/tasks/6102/changes', {
        method: 'POST',
        body: { reason: '' },
      }),
      422,
      'changes_reason_required',
    )
    const changed = await mockRequest<ReviewTaskDetail>('/workspace/review/tasks/6102/changes', {
      method: 'POST',
      body: { reason: '请补充采访时间地点' },
    })
    expect(changed.status).toBe('changes_requested')
    const approved = await mockRequest<ReviewTaskDetail>('/workspace/review/tasks/6102/approve', {
      method: 'POST',
      body: { comment: '修改到位' },
    })
    expect(approved.status).toBe('approved')
    expect(approved.logs.map((l) => l.action)).toEqual(['changes_requested', 'approve'])
  })

  it('批量通过：可处理的计数，已处理/不存在的进 skipped', async () => {
    const result = await mockRequest<BatchResult>('/workspace/review/batch-approve', {
      method: 'POST',
      body: { ids: [6101, 6102, 6105, 6106, 999999], comment: '批量通过' },
    })
    expect(result.processed).toBe(2)
    expect(result.skipped).toEqual([6105, 6106, 999999])
  })
})

describe('工作台 mock：精选状态机', () => {
  it('条目 published→featured→published，非法跃迁 409，未知 404', async () => {
    const featured = await mockRequest<FeatureResult>(
      '/workspace/entries/2/feature?featured=true',
      { method: 'POST' },
    )
    expect(featured).toEqual({ id: 2, featured: true, status: 'featured' })

    await expectError(
      mockRequest('/workspace/entries/2/feature?featured=true', { method: 'POST' }),
      409,
      'entry_not_featureable',
    )
    const unf = await mockRequest<FeatureResult>(
      '/workspace/entries/2/feature?featured=false',
      { method: 'POST' },
    )
    expect(unf.status).toBe('published')
    await expectError(
      mockRequest('/workspace/entries/2/feature?featured=false', { method: 'POST' }),
      409,
      'entry_not_featured',
    )
    await expectError(
      mockRequest('/workspace/entries/999999/feature?featured=true', { method: 'POST' }),
      404,
      'entry_not_found',
    )
  })

  it('作品精选切换 featured 标记，未知作品 404', async () => {
    const on = await mockRequest<FeatureResult>('/workspace/works/3/feature?featured=true', {
      method: 'POST',
    })
    expect(on).toEqual({ id: 3, featured: true, status: 'featured' })
    expect(mockWorks.find((w) => w.id === 3)?.featured).toBe(true)

    const off = await mockRequest<FeatureResult>('/workspace/works/3/feature?featured=false', {
      method: 'POST',
    })
    expect(off.status).toBe('published')
    expect(mockWorks.find((w) => w.id === 3)?.featured).toBe(false)

    await expectError(
      mockRequest('/workspace/works/999999/feature?featured=true', { method: 'POST' }),
      404,
      'work_not_found',
    )
  })
})

describe('工作台 mock：认领与评论审核', () => {
  it('认领筛选、通过、重复处理 409、空驳回原因 422、未知 404', async () => {
    const pending = await mockRequest<ClaimModeration[]>('/workspace/claims?status=pending')
    expect(pending).toHaveLength(2)

    const approved = await mockRequest<ClaimModeration>('/workspace/claims/6201/approve', {
      method: 'POST',
      body: { comment: '同意认领' },
    })
    expect(approved.status).toBe('approved')
    expect(approved.handledAt).not.toBeNull()

    await expectError(
      mockRequest('/workspace/claims/6201/approve', { method: 'POST', body: {} }),
      409,
      'claim_already_handled',
    )
    await expectError(
      mockRequest('/workspace/claims/6202/reject', {
        method: 'POST',
        body: { reason: '' },
      }),
      422,
      'reject_reason_required',
    )
    const rejected = await mockRequest<ClaimModeration>('/workspace/claims/6202/reject', {
      method: 'POST',
      body: { reason: '方向不符' },
    })
    expect(rejected.status).toBe('rejected')
    await expectError(
      mockRequest('/workspace/claims/999999/approve', { method: 'POST', body: {} }),
      404,
      'claim_not_found',
    )
  })

  it('评论默认待审核队列，通过/隐藏与冗余操作 409，all 看全部', async () => {
    const pending = await mockRequest<ModerationComment[]>('/workspace/comments')
    expect(pending).toHaveLength(3)
    expect(pending.every((c) => c.status === 'pending')).toBe(true)

    const visible = await mockRequest<ModerationComment>('/workspace/comments/6301/approve', {
      method: 'POST',
    })
    expect(visible.status).toBe('visible')
    await expectError(
      mockRequest('/workspace/comments/6301/approve', { method: 'POST' }),
      409,
      'comment_status_redundant',
    )

    const hidden = await mockRequest<ModerationComment>('/workspace/comments/6302/hide', {
      method: 'POST',
      body: { reason: '内容无关' },
    })
    expect(hidden.status).toBe('hidden')
    await expectError(
      mockRequest('/workspace/comments/6302/hide', { method: 'POST', body: { reason: 'x' } }),
      409,
      'comment_status_redundant',
    )

    const all = await mockRequest<ModerationComment[]>('/workspace/comments?status=all')
    expect(all).toHaveLength(5)
    await expectError(
      mockRequest('/workspace/comments/999999/approve', { method: 'POST' }),
      404,
      'comment_not_found',
    )
  })
})

describe('工作台 mock：教学看板 7 图', () => {
  it('使用曲线窗口随 days 收窄，字段完整', async () => {
    const curve = await mockRequest<UsagePoint[]>('/workspace/dashboard/usage?days=14')
    expect(curve).toHaveLength(14)
    expect(curve[0]).toHaveProperty('activeUsers')
    expect(curve[0]).toHaveProperty('views')
    expect(curve[0]).toHaveProperty('asks')
    expect(curve[0]).toHaveProperty('searches')
  })

  it('词云按热度倒序、难点 TOP5、提交类型与质量四档', async () => {
    const words = await mockRequest<{ name: string; value: number }[]>(
      '/workspace/dashboard/word-cloud',
    )
    expect(words.length).toBeGreaterThanOrEqual(10)
    expect(words[0].value).toBeGreaterThanOrEqual(words.at(-1)!.value)

    const difficult = await mockRequest<{ topic: string; heat: number }[]>(
      '/workspace/dashboard/difficult',
    )
    expect(difficult).toHaveLength(5)

    const submitTypes = await mockRequest<{ name: string; value: number }[]>(
      '/workspace/dashboard/submit-types',
    )
    expect(submitTypes).toHaveLength(5)

    const quality = await mockRequest<{ name: string; value: number }[]>(
      '/workspace/dashboard/quality',
    )
    expect(quality.map((q) => q.name)).toEqual(['优秀', '良好', '合格', '待提升'])
  })

  it('学习画像四档占比之和为 100，未知学生 404', async () => {
    const profile = await mockRequest<LearningProfile>(
      '/workspace/dashboard/learning-profile?studentId=3100',
    )
    expect(profile.studentId).toBe(3100)
    expect(
      profile.viewRatio + profile.askRatio + profile.submitRatio + profile.interactRatio,
    ).toBe(100)
    await expectError(
      mockRequest('/workspace/dashboard/learning-profile?studentId=999999'),
      404,
      'student_not_found',
    )
  })
})

describe('工作台 mock：关注名单与班级', () => {
  it('名单未解除优先；新增/重复 409/级别 422/未知学生 404', async () => {
    const list = await mockRequest<WatchlistItem[]>('/workspace/watchlist')
    expect(list[0].isResolved).toBe(false)
    expect(list.at(-1)?.isResolved).toBe(true)

    const created = await mockRequest<WatchlistItem>('/workspace/watchlist', {
      method: 'POST',
      body: { studentId: 3100, level: 'warning', reason: '课堂互动减少' },
    })
    expect(created.studentId).toBe(3100)
    expect(created.isResolved).toBe(false)

    await expectError(
      mockRequest('/workspace/watchlist', {
        method: 'POST',
        body: { studentId: 3103, level: 'danger', reason: '重复关注' },
      }),
      409,
      'watchlist_duplicate',
    )
    await expectError(
      mockRequest('/workspace/watchlist', {
        method: 'POST',
        body: { studentId: 3100, level: 'critical', reason: '坏级别' },
      }),
      422,
      'invalid_watch_level',
    )
    await expectError(
      mockRequest('/workspace/watchlist', {
        method: 'POST',
        body: { studentId: 999999, level: 'info', reason: '未知学生' },
      }),
      404,
      'student_not_found',
    )
  })

  it('解除关注幂等，未知记录 404', async () => {
    const resolved = await mockRequest<WatchlistItem>('/workspace/watchlist/6401/resolve', {
      method: 'POST',
    })
    expect(resolved.isResolved).toBe(true)
    const again = await mockRequest<WatchlistItem>('/workspace/watchlist/6401/resolve', {
      method: 'POST',
    })
    expect(again.isResolved).toBe(true)
    await expectError(
      mockRequest('/workspace/watchlist/999999/resolve', { method: 'POST' }),
      404,
      'watchlist_not_found',
    )
  })

  it('班级列表不带 students，班级学生明细与未知班级 404', async () => {
    const classes = await mockRequest<ClassInfo[]>('/workspace/classes')
    expect(classes).toHaveLength(3)
    expect('students' in classes[0]).toBe(false)
    expect(classes[0].studentCount).toBe(6)

    const students = await mockRequest<StudentBrief[]>(
      '/workspace/classes/5101/students',
    )
    expect(students).toHaveLength(6)
    expect(students[0]).toHaveProperty('eventCount')
    expect(students[0].className).toBe('六年级（1）班')

    await expectError(
      mockRequest('/workspace/classes/999999/students'),
      404,
      'class_not_found',
    )
  })
})
