import { request } from './client'
import type { PageResult, Work } from '@/types'

export const listWorks = (params: { page?: number; pageSize?: number; featured?: boolean } = {}) =>
  request<PageResult<Work>>('GET', '/works', {
    ...params,
    ...(params.featured ? { featured: 'true' } : {}),
  })
