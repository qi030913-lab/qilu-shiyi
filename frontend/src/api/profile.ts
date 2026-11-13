// 个人中心与站内通知：对齐后端 accounts 路由 /users/me/* 与 /notifications*
import { request } from './client'
import type {
  EntrySummary,
  MeStats,
  MyComment,
  NotificationItem,
  PageResult,
  Work,
} from '@/types'

export interface ProfilePageParams {
  page?: number
  pageSize?: number
}

// 我的收藏：仅仍可见（published/featured）的条目，按收藏时间倒序
export const getMyFavorites = (params: ProfilePageParams = {}) =>
  request<PageResult<EntrySummary>>(
    'GET',
    '/users/me/favorites',
    params as Record<string, unknown>,
  )

// 我的投稿：含 pending/rejected 全状态，用于审核进度跟踪
export const getMySubmissions = (params: ProfilePageParams = {}) =>
  request<PageResult<EntrySummary>>(
    'GET',
    '/users/me/submissions',
    params as Record<string, unknown>,
  )

// 我的作品：全状态（待审核/已发布/驳回）
export const getMyWorks = (params: ProfilePageParams = {}) =>
  request<PageResult<Work>>('GET', '/users/me/works', params as Record<string, unknown>)

export const getMyComments = () => request<MyComment[]>('GET', '/users/me/comments')

export const getMyStats = () => request<MeStats>('GET', '/users/me/stats')

export const listNotifications = (params: ProfilePageParams = {}) =>
  request<PageResult<NotificationItem>>(
    'GET',
    '/notifications',
    params as Record<string, unknown>,
  )

// 标记单条已读：后端幂等，重复调用仍返回该通知
export const markNotificationRead = (id: number) =>
  request<NotificationItem>('POST', `/notifications/${id}/read`)

// 全部已读：返回本次更新条数，无未读时 updated=0
export const markAllNotificationsRead = () =>
  request<{ updated: number }>('POST', '/notifications/read-all')
