// C5 站点装修端点：
// - 公开 GET /site/layout 匿名读 published；preview=1 仅管理员有效（后端视图内 get_optional_user 鉴权，
//   匿名/学生带 preview 收 403、坏令牌 401），预览绕过 60s 进程缓存直读 draft。
// - 控制台四端点走 Router 级 AdminAuth；发布带 expectedVersion 乐观锁，版本不匹配收 409。
import { request } from './client'
import type { SiteLayoutConsole, SiteLayoutTree } from '@/types'

// ---------- 公开消费（前台 store 首载） ----------
export const getPublicLayout = (preview = false) =>
  request<SiteLayoutTree>('GET', '/site/layout', preview ? { preview: 1 } : undefined)

// ---------- 控制台装修（管理员） ----------
export const getConsoleLayout = () =>
  request<SiteLayoutConsole>('GET', '/console/site-layout')

export const saveLayoutDraft = (tree: SiteLayoutTree) =>
  request<SiteLayoutConsole>('PUT', '/console/site-layout/draft', undefined, { tree })

export const publishLayout = (expectedVersion: number) =>
  request<SiteLayoutConsole>(
    'POST',
    '/console/site-layout/publish',
    undefined,
    { expectedVersion },
  )

export const resetLayoutDraft = () =>
  request<SiteLayoutConsole>('POST', '/console/site-layout/draft/reset')
