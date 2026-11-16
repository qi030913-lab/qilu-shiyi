// 站点运营公开消费端点：匿名可读；preview=1 仅管理员有效（后端视图内 get_optional_user 鉴权，
// 匿名/学生带 preview 会收到 403）。无激活数据时后端返回空数组，前台组件据此完全不渲染。
import { request } from './client'
import type { PublicAnnouncement, PublicBanner } from '@/types'

export const getPublicAnnouncements = (preview = false) =>
  request<PublicAnnouncement[]>('GET', '/announcements', preview ? { preview: 1 } : undefined)

export const getPublicBanners = (preview = false) =>
  request<PublicBanner[]>('GET', '/banners', preview ? { preview: 1 } : undefined)
