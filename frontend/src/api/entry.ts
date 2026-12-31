import { request } from './client'
import type {
  CommentItem,
  EntryDetail,
  EntryListParams,
  EntrySummary,
  PageResult,
} from '@/types'

export interface CurationReview {
  id: number
  teacherName: string
  school: string
  date: string
  content: string
}

// 投稿载荷：与 Ninja entries POST 对齐；mediaIds 来自先一步的 /media/uploads
export interface EntryCreatePayload {
  title: string
  categoryKey: string
  adcode: number
  regionName: string
  summary: string
  content: string
  tags: string[]
  sourceDoc?: string
  mediaIds?: number[]
}

export interface EntryCreateResult {
  id: number
  status: 'pending'
  createdAt: string
}

export const createEntry = (payload: EntryCreatePayload) =>
  request<EntryCreateResult>('POST', '/entries', undefined, payload as unknown as Record<string, unknown>)

export interface EntryUpdatePayload {
  title?: string
  categoryKey?: string
  adcode?: number
  regionName?: string
  summary?: string
  content?: string
  tags?: string[]
  mediaIds?: number[]
  reason?: string
}

// 编辑本人草稿/待审/驳回条目；草稿与驳回编辑后后端自动重新送审
export const updateEntry = (id: number, payload: EntryUpdatePayload) =>
  request<{ id: number; status: string }>(
    'PATCH',
    `/entries/${id}`,
    undefined,
    payload as unknown as Record<string, unknown>,
  )

// 撤回本人待审条目（转草稿）
export const withdrawEntry = (id: number) =>
  request<{ id: number; status: string }>('POST', `/entries/${id}/withdraw`)

export const listEntries = (params: EntryListParams = {}) =>
  request<PageResult<EntrySummary>>('GET', '/entries', params as Record<string, unknown>)

export const getEntry = (id: number) => request<EntryDetail>('GET', `/entries/${id}`)

export const getRelatedEntries = (id: number) =>
  request<EntrySummary[]>('GET', `/entries/${id}/related`)

export const getEntryComments = (id: number) =>
  request<CommentItem[]>('GET', `/entries/${id}/comments`)

export const postEntryComment = (id: number, content: string) =>
  request<CommentItem>('POST', `/entries/${id}/comments`, undefined, { content })

export const deleteEntryComment = (entryId: number, commentId: number) =>
  request<{ id: number; deleted: boolean }>('DELETE', `/entries/${entryId}/comments/${commentId}`)

export const getEntryReview = (id: number) =>
  request<CurationReview>('GET', `/entries/${id}/review`)

export interface ToggleResult {
  active: boolean
  count: number
}

// 切换式：再点一次取消，后端按关联表实时重算计数
export const toggleEntryLike = (id: number) =>
  request<ToggleResult>('POST', `/entries/${id}/like`)

export const toggleEntryFavorite = (id: number) =>
  request<ToggleResult>('POST', `/entries/${id}/favorite`)

export interface ClaimItem {
  id: number
  entryId: number
  entryTitle: string
  claimantName: string
  reason: string
  status: 'pending' | 'approved' | 'rejected' | 'closed'
  createdAt: string
}

export const listClaims = () => request<ClaimItem[]>('GET', '/claims')

export const createClaim = (id: number, reason: string) =>
  request<ClaimItem>('POST', `/entries/${id}/claims`, undefined, { reason })

export const getCitation = (id: number, style: 'gb' | 'apa') =>
  request<{ style: string; citation: string }>('GET', `/entries/${id}/citation`, { style })
