import { request } from './client'
import type {
  ChartSlice,
  GrowthCurve,
  NewsItem,
  PlatformStat,
  RelationNetwork,
} from '@/types'

export const getPlatformStats = () => request<PlatformStat[]>('GET', '/stats/platform')

export const getLatestNews = () => request<NewsItem[]>('GET', '/news')

export const getGrowthCurve = () => request<GrowthCurve>('GET', '/stats/growth-curve')

export const getCourseSource = () => request<ChartSlice[]>('GET', '/stats/course-source')

export const getRelationNetwork = () =>
  request<RelationNetwork>('GET', '/stats/relation-network')
