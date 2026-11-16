import { request } from './client'
import type {
  AuditLog,
  ConsoleSummary,
  ConsoleUser,
  ConsoleUserCreate,
  ConsoleUserUpdate,
  PageResult,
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
