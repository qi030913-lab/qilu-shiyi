import { request } from './client'
import type {
  AiContentKey,
  AiContentSetting,
  AiContentUpdate,
  Announcement,
  AnnouncementCreate,
  AnnouncementUpdate,
  AuditLog,
  CategoryCreate,
  CategoryUpdate,
  ConsoleCategory,
  ConsoleCurationReview,
  ConsoleEntry,
  ConsoleEntryUpdate,
  ConsoleExhibition,
  ConsoleExhibitionItem,
  ConsoleMapLandmark,
  ConsoleOkResult,
  ConsoleRelation,
  ConsoleSummary,
  ConsoleTag,
  ConsoleTopic,
  ConsoleUser,
  ConsoleUserCreate,
  ConsoleUserUpdate,
  CurationReviewInput,
  EntryStatus,
  ExhibitionCreate,
  ExhibitionItemCreate,
  ExhibitionItemUpdate,
  ExhibitionUpdate,
  HomeBackgroundUpdate,
  ConsoleHomeBackground,
  MapLandmarkCreate,
  MapLandmarkUpdate,
  PageResult,
  RelationCreate,
  TagCreate,
  TagUpdate,
  TopicCreate,
  TopicUpdate,
  UserRole,
} from '@/types'

// ---------- 控制台概览 ----------
export const getConsoleSummary = () =>
  request<ConsoleSummary>('GET', '/console/summary')

// ---------- 用户管理 ----------
export interface ConsoleUserQuery {
  page?: number
  pageSize?: number
  role?: UserRole | ''
  status?: 'active' | 'inactive' | ''
  keyword?: string
}

export const getConsoleUsers = (params: ConsoleUserQuery = {}) =>
  request<PageResult<ConsoleUser>>('GET', '/console/users', params as Record<string, unknown>)

export const createConsoleUser = (payload: ConsoleUserCreate) =>
  request<ConsoleUser>('POST', '/console/users', undefined, payload)

export const updateConsoleUser = (id: number, payload: ConsoleUserUpdate) =>
  request<ConsoleUser>('PATCH', `/console/users/${id}`, undefined, payload)

// ---------- 审计日志 ----------
export interface AuditLogQuery {
  page?: number
  pageSize?: number
  actorId?: number
  action?: string
  targetType?: string
  dateFrom?: string
  dateTo?: string
}

export const getAuditLogs = (params: AuditLogQuery = {}) =>
  request<PageResult<AuditLog>>('GET', '/console/audit-logs', params as Record<string, unknown>)

// ---------- C3：条目治理 ----------
export interface ConsoleEntryQuery {
  page?: number
  pageSize?: number
  keyword?: string
  categoryKey?: string
  status?: EntryStatus | ''
  includeDeleted?: boolean
}

export const getGovernEntries = (params: ConsoleEntryQuery = {}) =>
  request<PageResult<ConsoleEntry>>(
    'GET',
    '/console/entries',
    { ...params, includeDeleted: params.includeDeleted || undefined } as Record<string, unknown>,
  )

export const updateGovernEntry = (id: number, payload: ConsoleEntryUpdate) =>
  request<ConsoleEntry>('PATCH', `/console/entries/${id}`, undefined, payload)

export const softDeleteGovernEntry = (id: number) =>
  request<ConsoleEntry>('POST', `/console/entries/${id}/soft-delete`)

export const restoreGovernEntry = (id: number) =>
  request<ConsoleEntry>('POST', `/console/entries/${id}/restore`)

export const upsertCurationReview = (id: number, payload: CurationReviewInput) =>
  request<ConsoleCurationReview>('POST', `/console/entries/${id}/reviews`, undefined, payload)

export interface RelationQuery {
  entryId?: number
}

export const getConsoleRelations = (params: RelationQuery = {}) =>
  request<ConsoleRelation[]>('GET', '/console/relations', params as Record<string, unknown>)

export const createConsoleRelation = (payload: RelationCreate) =>
  request<ConsoleRelation>('POST', '/console/relations', undefined, payload)

export const deleteConsoleRelation = (id: number) =>
  request<ConsoleOkResult>('DELETE', `/console/relations/${id}`)

// ---------- C3：分类词表 ----------
export const getConsoleCategories = () => request<ConsoleCategory[]>('GET', '/console/categories')

export const createConsoleCategory = (payload: CategoryCreate) =>
  request<ConsoleCategory>('POST', '/console/categories', undefined, payload)

export const updateConsoleCategory = (key: string, payload: CategoryUpdate) =>
  request<ConsoleCategory>('PATCH', `/console/categories/${key}`, undefined, payload)

// ---------- 地图组件运营（城市代表图标） ----------
export const getConsoleMapLandmarks = (cityAdcode?: number) =>
  request<ConsoleMapLandmark[]>(
    'GET',
    '/console/map-landmarks',
    cityAdcode ? { cityAdcode } : undefined,
  )

export const createConsoleMapLandmark = (payload: MapLandmarkCreate) =>
  request<ConsoleMapLandmark>('POST', '/console/map-landmarks', undefined, payload)

export const updateConsoleMapLandmark = (id: number, payload: MapLandmarkUpdate) =>
  request<ConsoleMapLandmark>('PATCH', `/console/map-landmarks/${id}`, undefined, payload)

export const deleteConsoleMapLandmark = (id: number) =>
  request<ConsoleOkResult>('DELETE', `/console/map-landmarks/${id}`)

export const getConsoleTags = () => request<ConsoleTag[]>('GET', '/console/tags')

export const createConsoleTag = (payload: TagCreate) =>
  request<ConsoleTag>('POST', '/console/tags', undefined, payload)

export const updateConsoleTag = (id: number, payload: TagUpdate) =>
  request<ConsoleTag>('PATCH', `/console/tags/${id}`, undefined, payload)

export const getConsoleTopics = () => request<ConsoleTopic[]>('GET', '/console/topics')

export const createConsoleTopic = (payload: TopicCreate) =>
  request<ConsoleTopic>('POST', '/console/topics', undefined, payload)

export const updateConsoleTopic = (key: string, payload: TopicUpdate) =>
  request<ConsoleTopic>('PATCH', `/console/topics/${key}`, undefined, payload)

// ---------- C3：数字展览 ----------
export interface ExhibitionQuery {
  includeDeleted?: boolean
}

export const getConsoleExhibitions = (params: ExhibitionQuery = {}) =>
  request<ConsoleExhibition[]>(
    'GET',
    '/console/exhibitions',
    { includeDeleted: params.includeDeleted || undefined } as Record<string, unknown>,
  )

export const createConsoleExhibition = (payload: ExhibitionCreate) =>
  request<ConsoleExhibition>('POST', '/console/exhibitions', undefined, payload)

export const updateConsoleExhibition = (id: number, payload: ExhibitionUpdate) =>
  request<ConsoleExhibition>('PATCH', `/console/exhibitions/${id}`, undefined, payload)

export const getExhibitionItems = (id: number) =>
  request<ConsoleExhibitionItem[]>('GET', `/console/exhibitions/${id}/items`)

export const addExhibitionItem = (id: number, payload: ExhibitionItemCreate) =>
  request<ConsoleExhibitionItem>('POST', `/console/exhibitions/${id}/items`, undefined, payload)

export const updateExhibitionItem = (
  exhibitionId: number,
  itemId: number,
  payload: ExhibitionItemUpdate,
) =>
  request<ConsoleExhibitionItem>(
    'PATCH',
    `/console/exhibitions/${exhibitionId}/items/${itemId}`,
    undefined,
    payload,
  )

export const deleteExhibitionItem = (exhibitionId: number, itemId: number) =>
  request<ConsoleOkResult>('DELETE', `/console/exhibitions/${exhibitionId}/items/${itemId}`)

// ---------- C4：站点运营·公告（6 端点） ----------
export interface AnnouncementQuery {
  page?: number
  pageSize?: number
  status?: Announcement['status'] | ''
  keyword?: string
}

export const getConsoleAnnouncements = (params: AnnouncementQuery = {}) =>
  request<PageResult<Announcement>>(
    'GET',
    '/console/announcements',
    params as Record<string, unknown>,
  )

export const createConsoleAnnouncement = (payload: AnnouncementCreate) =>
  request<Announcement>('POST', '/console/announcements', undefined, payload)

export const updateConsoleAnnouncement = (id: number, payload: AnnouncementUpdate) =>
  request<Announcement>('PATCH', `/console/announcements/${id}`, undefined, payload)

export const publishConsoleAnnouncement = (id: number) =>
  request<Announcement>('POST', `/console/announcements/${id}/publish`)

export const unpublishConsoleAnnouncement = (id: number) =>
  request<Announcement>('POST', `/console/announcements/${id}/unpublish`)

export const deleteConsoleAnnouncement = (id: number) =>
  request<ConsoleOkResult>('DELETE', `/console/announcements/${id}`)

// ---------- C4：AI 运营内容（2 端点） ----------
export const getAiContent = (key: AiContentKey | string) =>
  request<AiContentSetting>('GET', `/console/ai-content/${key}`)

export const updateAiContent = (key: AiContentKey | string, payload: AiContentUpdate) =>
  request<AiContentSetting>('PUT', `/console/ai-content/${key}`, undefined, payload)

// ---------- 首页背景运营（单例） ----------
export const getConsoleHomeBackground = () =>
  request<ConsoleHomeBackground>('GET', '/console/home-background')

export const updateConsoleHomeBackground = (payload: HomeBackgroundUpdate) =>
  request<ConsoleHomeBackground>('PATCH', '/console/home-background', undefined, payload)
