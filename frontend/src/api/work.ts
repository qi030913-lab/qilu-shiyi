import { request } from './client'
import type { PageResult, PlatformStat, Work, WorkDetail } from '@/types'

export type WorkTypeFilter = Work['workType'] | 'all'

export interface WorkCreatePayload {
  title: string
  workType: Work['workType']
  summary: string
  content: string
  sourceCourse?: string
  mediaIds?: number[]
}

export const createWork = (payload: WorkCreatePayload) =>
  request<{ id: number; status: string; createdAt: string }>(
    'POST',
    '/works',
    undefined,
    payload as unknown as Record<string, unknown>,
  )

export const listWorks = (
  params: { page?: number; pageSize?: number; featured?: boolean; workType?: Work['workType'] } = {},
) =>
  request<PageResult<Work>>('GET', '/works', {
    ...params,
    ...(params.featured ? { featured: 'true' } : {}),
  })

export const getWork = (id: number | string) => request<WorkDetail>('GET', `/works/${id}`)

export const getWorksStats = () => request<PlatformStat[]>('GET', '/works/stats')
