import { request } from './client'
import type { EntryDetail, EntryListParams, EntrySummary, PageResult } from '@/types'

export const listEntries = (params: EntryListParams = {}) =>
  request<PageResult<EntrySummary>>('GET', '/entries', params as Record<string, unknown>)

export const getEntry = (id: number) => request<EntryDetail>('GET', `/entries/${id}`)

export const getRelatedEntries = (id: number) =>
  request<EntrySummary[]>('GET', `/entries/${id}/related`)
