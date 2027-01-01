import { request } from './client'
import type {
  BatchResult,
  ClaimModeration,
  ClassCreated,
  ClassInfo,
  DashboardSummary,
  DifficultTopic,
  FeatureResult,
  LearningProfile,
  ModerationComment,
  MyClass,
  PageResult,
  ReviewTask,
  ReviewTaskDetail,
  StudentBrief,
  UsagePoint,
  WatchLevel,
  WatchlistItem,
  WordTerm,
} from '@/types'
import type { ChartSlice } from '@/types'

// ---------- 待办摘要 ----------
export const getWorkspaceSummary = () =>
  request<DashboardSummary>('GET', '/workspace/summary')

// ---------- 审核队列 ----------
export interface ReviewTaskQuery {
  page?: number
  pageSize?: number
  targetType?: string
  status?: string
}

export const getReviewTasks = (params: ReviewTaskQuery = {}) =>
  request<PageResult<ReviewTask>>('GET', '/workspace/review/tasks', params as Record<string, unknown>)

export const getReviewTaskDetail = (id: number) =>
  request<ReviewTaskDetail>('GET', `/workspace/review/tasks/${id}`)

export const approveReviewTask = (id: number, comment = '') =>
  request<ReviewTaskDetail>('POST', `/workspace/review/tasks/${id}/approve`, undefined, { comment })

export const rejectReviewTask = (id: number, reason: string) =>
  request<ReviewTaskDetail>('POST', `/workspace/review/tasks/${id}/reject`, undefined, { reason })

export const requestReviewChanges = (id: number, reason: string) =>
  request<ReviewTaskDetail>('POST', `/workspace/review/tasks/${id}/changes`, undefined, { reason })

export const batchApproveReviewTasks = (ids: number[], comment = '') =>
  request<BatchResult>('POST', '/workspace/review/batch-approve', undefined, { ids, comment })

// ---------- 精选 ----------
export const featureEntry = (entryId: number, featured: boolean) =>
  request<FeatureResult>('POST', `/workspace/entries/${entryId}/feature`, { featured })

export const featureWork = (workId: number, featured: boolean) =>
  request<FeatureResult>('POST', `/workspace/works/${workId}/feature`, { featured })

// ---------- 沉淀机制：作品添加到条目 ----------
export interface WorkConvertResult {
  id: number
  entryId: number
  entryTitle: string
}

export const convertWorkToEntry = (workId: number, categoryKey: string, adcode: number) =>
  request<WorkConvertResult>('POST', `/workspace/works/${workId}/convert-to-entry`, undefined, {
    categoryKey,
    adcode,
  })

// 收录为条目（学生投稿条目同步作品专用）：把 approved 条目正式发布进条目库
export const publishWorkEntry = (workId: number) =>
  request<WorkConvertResult>('POST', `/workspace/works/${workId}/publish-entry`)

// ---------- 认领审批 ----------
export const getWorkspaceClaims = (status?: string) =>
  request<ClaimModeration[]>('GET', '/workspace/claims', status ? { status } : undefined)

export const approveClaim = (id: number, comment = '') =>
  request<ClaimModeration>('POST', `/workspace/claims/${id}/approve`, undefined, { comment })

export const rejectClaim = (id: number, reason: string) =>
  request<ClaimModeration>('POST', `/workspace/claims/${id}/reject`, undefined, { reason })

// ---------- 评论审核 ----------
export const getModerationComments = (status = 'pending') =>
  request<ModerationComment[]>('GET', '/workspace/comments', { status })

export const approveComment = (id: number) =>
  request<ModerationComment>('POST', `/workspace/comments/${id}/approve`)

export const hideComment = (id: number, reason: string) =>
  request<ModerationComment>('POST', `/workspace/comments/${id}/hide`, undefined, { reason })

// ---------- 教学看板 7 图 ----------
export const getUsageCurve = (days = 30) =>
  request<UsagePoint[]>('GET', '/workspace/dashboard/usage', { days })

export const getWordCloud = (days = 30) =>
  request<WordTerm[]>('GET', '/workspace/dashboard/word-cloud', { days })

export const getDifficultTopics = () =>
  request<DifficultTopic[]>('GET', '/workspace/dashboard/difficult')

export const getSubmitTypes = (days = 30) =>
  request<ChartSlice[]>('GET', '/workspace/dashboard/submit-types', { days })

export const getQualityDistribution = (days = 30) =>
  request<ChartSlice[]>('GET', '/workspace/dashboard/quality', { days })

export const getLearningProfile = (studentId: number) =>
  request<LearningProfile>('GET', '/workspace/dashboard/learning-profile', { studentId })

// ---------- 需关注名单 ----------
export const getWatchlist = () =>
  request<WatchlistItem[]>('GET', '/workspace/watchlist')

export const addWatchlist = (payload: { studentId: number; level: WatchLevel; reason: string }) =>
  request<WatchlistItem>('POST', '/workspace/watchlist', undefined, payload)

export const resolveWatchlist = (id: number) =>
  request<WatchlistItem>('POST', `/workspace/watchlist/${id}/resolve`)

// ---------- 班级与学生 ----------
export const getClasses = () => request<ClassInfo[]>('GET', '/workspace/classes')

export const getClassStudents = (classId: number) =>
  request<StudentBrief[]>('GET', `/workspace/classes/${classId}/students`)

// ---------- 班级归属链路：教师建班 / 邀请码 / 学生入班 ----------
export interface ClassCreatePayload {
  name: string
  school?: string
}

export const createClass = (payload: ClassCreatePayload) =>
  request<ClassCreated>('POST', '/workspace/classes', undefined, payload)

export const refreshInviteCode = (classId: number) =>
  request<ClassCreated>('POST', `/workspace/classes/${classId}/invite-code/refresh`)

export const joinClass = (inviteCode: string) =>
  request<MyClass>('POST', '/workspace/classes/join', undefined, { inviteCode })

export const getMyClasses = () => request<MyClass[]>('GET', '/workspace/classes/mine')
