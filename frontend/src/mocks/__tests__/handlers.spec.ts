import { describe, expect, it } from 'vitest'
import { mockRequest } from '@/mocks'
import type { EntryDetail, PageResult, EntrySummary, Work } from '@/types'

describe('mock 数据通道', () => {
  it('health 返回服务信息', async () => {
    const health = await mockRequest<{ status: string; service: string }>('/health')
    expect(health.status).toBe('ok')
    expect(health.service).toContain('mock')
  })

  it('条目分页：默认 9 条且 total 为全量', async () => {
    const page = await mockRequest<PageResult<EntrySummary>>('/entries?page=1&pageSize=9')
    expect(page.items).toHaveLength(9)
    expect(page.total).toBeGreaterThanOrEqual(14)
  })

  it('条目过滤：分类 + 市级 adcode 前缀匹配', async () => {
    const page = await mockRequest<PageResult<EntrySummary>>(
      '/entries?categoryKey=festival&adcode=370700&pageSize=20',
    )
    expect(page.items.length).toBeGreaterThan(0)
    expect(page.items.every((e) => e.categoryKey === 'festival')).toBe(true)
    expect(page.items.every((e) => String(e.adcode).startsWith('3707'))).toBe(true)
  })

  it('关键词命中标题/标签/地区', async () => {
    const page = await mockRequest<PageResult<EntrySummary>>('/entries?keyword=风筝&pageSize=20')
    expect(page.items.some((e) => e.title === '潍坊风筝')).toBe(true)
  })

  it('热度排序：viewCount 降序', async () => {
    const page = await mockRequest<PageResult<EntrySummary>>('/entries?order=hot&pageSize=5')
    const counts = page.items.map((e) => e.viewCount)
    expect([...counts].sort((a, b) => b - a)).toEqual(counts)
  })

  it('条目 status 口径与后端同构：featured/continuation/不可见状态回落', async () => {
    const featured = await mockRequest<PageResult<EntrySummary>>('/entries?status=featured&pageSize=50')
    expect(featured.items.length).toBeGreaterThan(0)
    expect(featured.items.every((e) => e.status === 'featured')).toBe(true)

    const continuation = await mockRequest<PageResult<EntrySummary>>('/entries?status=continuation&pageSize=50')
    // 可续写 = 全部公开可见条目（精选只是荣誉标记，不关闭续写）
    expect(continuation.items.every((e) => e.status === 'published' || e.status === 'featured')).toBe(true)

    // 后端 list_entries 的 queryset 起点即可见集：draft/pending/rejected 不会暴露，
    // 回落到与默认/published 相同的可见集合（published + featured）
    const def = await mockRequest<PageResult<EntrySummary>>('/entries?pageSize=50')
    for (const hidden of ['draft', 'pending', 'rejected', 'published']) {
      const resp = await mockRequest<PageResult<EntrySummary>>(`/entries?status=${hidden}&pageSize=50`)
      expect(resp.total).toBe(def.total)
      expect(resp.items.every((e) => e.status === 'published' || e.status === 'featured')).toBe(true)
    }
  })

  it('详情 404 走结构化错误', async () => {
    await expect(mockRequest('/entries/9999')).rejects.toMatchObject({ status: 404, code: 'entry_not_found' })
  })

  it('地区密度统计按市聚合', async () => {
    const stats = await mockRequest<{ adcode: number; entryCount: number }[]>('/regions/stats')
    const weifang = stats.find((s) => s.adcode === 370700)
    expect(weifang?.entryCount).toBeGreaterThanOrEqual(2)
    expect(stats).toHaveLength(16)
  })

  it('区县级统计：潍坊只返回寒亭区且去掉市名前缀', async () => {
    const stats = await mockRequest<{ name: string; entryCount: number }[]>('/regions/370700/stats')
    expect(stats.some((s) => s.name === '寒亭区')).toBe(true)
    expect(stats.every((s) => !s.name.startsWith('潍坊市'))).toBe(true)
  })

  it('AI 回复带条目引用卡', async () => {
    const resp = await mockRequest<{ message: { citations: { entryId: number }[] } }>('/ai/conversations/messages', {
      method: 'POST',
      body: { content: '风筝' },
    })
    expect(resp.message.citations.length).toBeGreaterThan(0)
  })

  it('未注册路由抛 mock_route_missing', async () => {
    await expect(mockRequest('/nope')).rejects.toMatchObject({ code: 'mock_route_missing' })
  })

  it('平台统计与看板数据可访问', async () => {
    const stats = await mockRequest<{ key: string; value: string }[]>('/stats/platform')
    expect(stats).toHaveLength(6)
    const news = await mockRequest<{ id: number }[]>('/news')
    expect(news.length).toBeGreaterThanOrEqual(5)
    const curve = await mockRequest<{ months: string[]; students: number[] }>('/stats/growth-curve')
    expect(curve.months).toHaveLength(6)
    expect(curve.students.at(-1)).toBe(892)
  })

  it('成果页统计与类型过滤', async () => {
    const stats = await mockRequest<{ label: string }[]>('/works/stats')
    expect(stats).toHaveLength(6)
    const page = await mockRequest<PageResult<Work>>('/works?workType=video&pageSize=20')
    expect(page.items.every((w) => w.workType === 'video')).toBe(true)
  })

  it('条目评论：无专属评论时回落共享池', async () => {
    const comments = await mockRequest<{ entryId: number }[]>('/entries/2/comments')
    expect(comments.length).toBeGreaterThan(0)
    expect(comments.every((c) => c.entryId === 2)).toBe(true)
  })

  it('AI 推荐提问与能力清单', async () => {
    const groups = await mockRequest<{ group: string; questions: string[] }[]>('/ai/suggestions')
    expect(groups.length).toBeGreaterThanOrEqual(4)
    const caps = await mockRequest<{ key: string }[]>('/ai/capabilities')
    expect(caps).toHaveLength(5)
  })

  it('投稿 POST /entries 回显待审核状态且不落库', async () => {
    const before = await mockRequest<PageResult<EntrySummary>>('/entries?pageSize=1')
    const resp = await mockRequest<{ id: number; status: string; title: string }>('/entries', {
      method: 'POST',
      body: { title: '测试投稿条目', categoryKey: 'festival', adcode: 370100, regionName: '济南市' },
    })
    expect(resp.status).toBe('pending')
    expect(resp.title).toBe('测试投稿条目')
    expect(typeof resp.id).toBe('number')
    // 不落库：提交前后全量总数一致
    const after = await mockRequest<PageResult<EntrySummary>>('/entries?pageSize=1')
    expect(after.total).toBe(before.total)
  })

  it('开放续写口径返回全部公开可见条目（精选不关闭续写）', async () => {
    const page = await mockRequest<PageResult<EntrySummary>>(
      '/entries?status=continuation&pageSize=20',
    )
    expect(page.items.every((e) => e.status === 'published' || e.status === 'featured')).toBe(true)
  })

  it('全部条目详情可按摘要 id 取到', async () => {
    const page = await mockRequest<PageResult<EntrySummary>>('/entries?pageSize=20')
    for (const summary of page.items) {
      const detail = await mockRequest<EntryDetail>(`/entries/${summary.id}`)
      expect(detail.id).toBe(summary.id)
      expect(detail.content.length).toBeGreaterThan(20)
    }
  })
})
