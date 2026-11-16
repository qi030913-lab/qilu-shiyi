import { request } from './client'
import type { ConsoleSummary } from '@/types'

// ---------- 控制台概览 ----------
export const getConsoleSummary = () =>
  request<ConsoleSummary>('GET', '/console/summary')
