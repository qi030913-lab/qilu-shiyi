import { request } from './client'
import type { PageResult, PlatformStat, Work } from '@/types'

export type WorkTypeFilter = Work['workType'] | 'all'

export const listWorks = (
  params: { page?: number; pageSize?: number; featured?: boolean; workType?: Work['workType'] } = {},
) =>
  request<PageResult<Work>>('GET', '/works', {
    ...params,
    ...(params.featured ? { featured: 'true' } : {}),
  })

export const getWorksStats = () => request<PlatformStat[]>('GET', '/works/stats')
