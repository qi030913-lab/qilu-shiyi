// 站点运营公开消费端点：匿名可读；preview=1 仅管理员有效（后端视图内 get_optional_user 鉴权，
// 匿名/学生带 preview 会收到 403）。
import { request } from './client'
import type { PublicAnnouncement, PublicHomeBackground } from '@/types'

export const getPublicAnnouncements = (preview = false) =>
  request<PublicAnnouncement[]>('GET', '/announcements', preview ? { preview: 1 } : undefined)

export const getPublicHomeBackground = () =>
  request<PublicHomeBackground>('GET', '/home-background')
