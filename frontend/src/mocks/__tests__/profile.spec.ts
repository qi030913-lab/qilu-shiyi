import { describe, expect, it } from 'vitest'
import { mockRequest } from '@/mocks'
import type { MeStats, MyComment, NotificationItem, PageResult, EntrySummary, Work } from '@/types'

describe('个人中心 mock 通道', () => {
  it('六指标 stats 字段完整', async () => {
    const stats = await mockRequest<MeStats>('/users/me/stats')
    expect(Object.keys(stats).sort()).toEqual(
      ['claims', 'comments', 'favorites', 'submissions', 'unreadNotifications', 'works'].sort(),
    )
    expect(stats.favorites).toBeGreaterThan(0)
  })

  it('我的收藏分页且仅返回可见条目', async () => {
    const page = await mockRequest<PageResult<EntrySummary>>('/users/me/favorites?page=1&pageSize=2')
    expect(page.items).toHaveLength(2)
    expect(page.total).toBe(4)
    expect(page.items.every((e) => e.status === 'published' || e.status === 'featured')).toBe(true)
  })

  it('我的投稿覆盖待审核与驳回状态', async () => {
    const page = await mockRequest<PageResult<EntrySummary>>('/users/me/submissions?pageSize=10')
    const statuses = page.items.map((e) => e.status)
    expect(statuses).toContain('pending')
    expect(statuses).toContain('rejected')
  })

  it('我的作品与评论可取回', async () => {
    const works = await mockRequest<PageResult<Work>>('/users/me/works')
    expect(works.items.length).toBeGreaterThan(0)
    const comments = await mockRequest<MyComment[]>('/users/me/comments')
    expect(comments.every((c) => c.entryTitle)).toBe(true)
  })

  it('通知分页且初始含未读', async () => {
    const page = await mockRequest<PageResult<NotificationItem>>('/notifications?pageSize=10')
    expect(page.items.length).toBeGreaterThanOrEqual(3)
    expect(page.items.some((n) => !n.isRead)).toBe(true)
  })

  it('单条已读：翻转 isRead 且 stats 未读数递减', async () => {
    const before = await mockRequest<MeStats>('/users/me/stats')
    const page = await mockRequest<PageResult<NotificationItem>>('/notifications?pageSize=10')
    const unread = page.items.find((n) => !n.isRead)!
    const updated = await mockRequest<NotificationItem>(`/notifications/${unread.id}/read`, { method: 'POST' })
    expect(updated.isRead).toBe(true)
    // 幂等：再读一次仍是已读，不报错
    const again = await mockRequest<NotificationItem>(`/notifications/${unread.id}/read`, { method: 'POST' })
    expect(again.isRead).toBe(true)
    const after = await mockRequest<MeStats>('/users/me/stats')
    expect(after.unreadNotifications).toBe(before.unreadNotifications - 1)
  })

  it('未知通知 404 走结构化错误', async () => {
    await expect(mockRequest('/notifications/999999/read', { method: 'POST' })).rejects.toMatchObject({
      status: 404,
      code: 'notification_not_found',
    })
  })

  it('全部已读返回更新数，二次调用 updated=0', async () => {
    const first = await mockRequest<{ updated: number }>('/notifications/read-all', { method: 'POST' })
    expect(first.updated).toBeGreaterThanOrEqual(0)
    const second = await mockRequest<{ updated: number }>('/notifications/read-all', { method: 'POST' })
    expect(second.updated).toBe(0)
    const stats = await mockRequest<MeStats>('/users/me/stats')
    expect(stats.unreadNotifications).toBe(0)
  })
})
