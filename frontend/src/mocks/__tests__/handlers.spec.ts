import { describe, expect, it } from 'vitest'
import { mockRequest } from '@/mocks'
import { matchRoute } from '@/mocks/registry'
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

  it('topicKey 专题过滤：red 命中沂蒙词根条目，未知 key 与后端一致返回空页', async () => {
    const red = await mockRequest<PageResult<EntrySummary>>('/entries?topicKey=red&pageSize=50')
    expect(red.items.length).toBeGreaterThan(0)
    expect(
      red.items.every((e) =>
        [e.title, e.summary, e.regionName, ...e.tags].join(' ').match(/红色|沂蒙|革命/),
      ),
    ).toBe(true)

    const unknown = await mockRequest<PageResult<EntrySummary>>(
      '/entries?topicKey=not_a_topic&pageSize=50',
    )
    expect(unknown.items).toHaveLength(0)
    expect(unknown.total).toBe(0)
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

  it('投稿 POST /entries 回显待审核状态且不落库（未登录 401，登录后放行）', async () => {
    // 与后端 BearerAuth 同口径：未登录直接 401
    await expect(
      mockRequest('/entries', { method: 'POST', body: { title: '匿名投稿' } }),
    ).rejects.toMatchObject({ status: 401, code: 'unauthorized' })

    const before = await mockRequest<PageResult<EntrySummary>>('/entries?pageSize=1')
    const resp = await mockRequest<{ id: number; status: string; title: string }>('/entries', {
      method: 'POST',
      headers: { Authorization: 'Bearer mock-token' },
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

  it('点赞切换式：激活再取消，计数随标记实时增减并复位', async () => {
    const detail = await mockRequest<EntryDetail>('/entries/1')
    const base = detail.likeCount
    const on = await mockRequest<{ active: boolean; count: number }>('/entries/1/like', { method: 'POST' })
    expect(on).toEqual({ active: true, count: base + 1 })
    const off = await mockRequest<{ active: boolean; count: number }>('/entries/1/like', { method: 'POST' })
    expect(off).toEqual({ active: false, count: base })
    // 未知条目走与后端同构的 404
    await expect(mockRequest('/entries/9999/like', { method: 'POST' })).rejects.toMatchObject({
      status: 404,
      code: 'entry_not_found',
    })
  })

  it('收藏切换式：激活再取消，计数随标记实时增减并复位', async () => {
    const detail = await mockRequest<EntryDetail>('/entries/1')
    const base = detail.favoriteCount
    const on = await mockRequest<{ active: boolean; count: number }>('/entries/1/favorite', {
      method: 'POST',
    })
    expect(on).toEqual({ active: true, count: base + 1 })
    const off = await mockRequest<{ active: boolean; count: number }>('/entries/1/favorite', {
      method: 'POST',
    })
    expect(off).toEqual({ active: false, count: base })
  })

  it('续写认领：列表 → 申请落池 → 重复申请 409 → 未知条目 404', async () => {
    // GET /claims 返回内存池活引用，先固化长度，避免 unshift 后两个变量指向同一数组
    const beforeCount = (await mockRequest<Array<{ entryId: number }>>('/claims')).length
    const created = await mockRequest<{ id: number; entryId: number; status: string }>(
      '/entries/2/claims',
      { method: 'POST', body: { reason: '寒假研学小组计划走访作坊' } },
    )
    expect(created).toMatchObject({ entryId: 2, status: 'pending' })
    const after = await mockRequest<Array<{ entryId: number }>>('/claims')
    expect(after).toHaveLength(beforeCount + 1)
    expect(after.some((c) => c.entryId === 2)).toBe(true)
    await expect(
      mockRequest('/entries/2/claims', { method: 'POST', body: { reason: '重复申请' } }),
    ).rejects.toMatchObject({ status: 409, code: 'claim_duplicate' })
    await expect(
      mockRequest('/entries/9999/claims', { method: 'POST', body: { reason: 'x' } }),
    ).rejects.toMatchObject({ status: 404, code: 'entry_not_found' })
  })

  it('引用端点：GB/T 7714 默认、APA 显式指定，文案含条目标题', async () => {
    const gb = await mockRequest<{ style: string; citation: string }>('/entries/1/citation')
    expect(gb.style).toBe('gb')
    expect(gb.citation).toContain('潍坊风筝')
    expect(gb.citation).toContain('[EB/OL]')
    const apa = await mockRequest<{ style: string; citation: string }>('/entries/1/citation?style=apa')
    expect(apa.style).toBe('apa')
    expect(apa.citation).toContain('Retrieved from')
  })
})

// 漂移守卫：api 层 request() 声明的每个端点都必须注册 mock 处理器。
// 新增端点时同步登记本清单，漏写 mock 会在此处红灯，避免 mock 演示模式静默坏链路。
const API_ROUTE_MANIFEST: Array<[string, string]> = [
  ['GET', '/health'],
  ['GET', '/version'],
  ['GET', '/regions'],
  ['GET', '/regions/stats'],
  ['GET', '/regions/landmarks'],
  ['GET', '/home-background'],
  ['GET', '/regions/:adcode/children'],
  ['GET', '/regions/:adcode/towns'],
  ['GET', '/regions/:adcode/stats'],
  ['GET', '/categories'],
  ['GET', '/entries'],
  ['POST', '/entries'],
  ['GET', '/entries/:id'],
  ['GET', '/entries/:id/related'],
  ['GET', '/entries/:id/comments'],
  ['POST', '/entries/:id/comments'],
  ['GET', '/entries/:id/review'],
  ['POST', '/entries/:id/like'],
  ['POST', '/entries/:id/favorite'],
  ['GET', '/claims'],
  ['POST', '/entries/:id/claims'],
  ['GET', '/entries/:id/citation'],
  ['GET', '/works'],
  ['GET', '/works/stats'],
  ['GET', '/stats/platform'],
  ['GET', '/news'],
  ['GET', '/stats/growth-curve'],
  ['GET', '/stats/course-source'],
  ['GET', '/stats/relation-network'],
  ['POST', '/auth/login'],
  ['POST', '/auth/register'],
  ['GET', '/users/me'],
  ['GET', '/ai/suggestions'],
  ['GET', '/ai/capabilities'],
  ['POST', '/ai/conversations'],
  ['GET', '/ai/conversations'],
  ['POST', '/ai/conversations/messages'],
  ['GET', '/ai/conversations/:id'],
  ['DELETE', '/ai/conversations/:id'],
  ['GET', '/users/me/favorites'],
  ['GET', '/users/me/submissions'],
  ['GET', '/users/me/works'],
  ['GET', '/users/me/comments'],
  ['GET', '/users/me/stats'],
  ['GET', '/notifications'],
  ['POST', '/notifications/:id/read'],
  ['POST', '/notifications/read-all'],
  ['GET', '/workspace/summary'],
  ['GET', '/workspace/review/tasks'],
  ['GET', '/workspace/review/tasks/:id'],
  ['POST', '/workspace/review/tasks/:id/approve'],
  ['POST', '/workspace/review/tasks/:id/reject'],
  ['POST', '/workspace/review/tasks/:id/changes'],
  ['POST', '/workspace/review/batch-approve'],
  ['POST', '/workspace/entries/:id/feature'],
  ['POST', '/workspace/works/:id/feature'],
  ['POST', '/workspace/works/:id/publish-entry'],
  ['GET', '/workspace/claims'],
  ['POST', '/workspace/claims/:id/approve'],
  ['POST', '/workspace/claims/:id/reject'],
  ['GET', '/workspace/comments'],
  ['POST', '/workspace/comments/:id/approve'],
  ['POST', '/workspace/comments/:id/hide'],
  ['GET', '/workspace/dashboard/usage'],
  ['GET', '/workspace/dashboard/word-cloud'],
  ['GET', '/workspace/dashboard/difficult'],
  ['GET', '/workspace/dashboard/submit-types'],
  ['GET', '/workspace/dashboard/quality'],
  ['GET', '/workspace/dashboard/learning-profile'],
  ['GET', '/workspace/watchlist'],
  ['POST', '/workspace/watchlist'],
  ['POST', '/workspace/watchlist/:id/resolve'],
  ['GET', '/workspace/classes'],
  ['GET', '/workspace/classes/:id/students'],
  ['GET', '/console/summary'],
  ['GET', '/console/users'],
  ['POST', '/console/users'],
  ['PATCH', '/console/users/:id'],
  ['GET', '/console/audit-logs'],
  // C3 内容治理：条目 8 + 词表 9 + 展览 7 = 24 条
  ['GET', '/console/entries'],
  ['PATCH', '/console/entries/:id'],
  ['POST', '/console/entries/:id/soft-delete'],
  ['POST', '/console/entries/:id/restore'],
  ['POST', '/console/entries/:id/reviews'],
  ['GET', '/console/relations'],
  ['POST', '/console/relations'],
  ['DELETE', '/console/relations/:id'],
  ['GET', '/console/categories'],
  ['POST', '/console/categories'],
  ['PATCH', '/console/categories/:key'],
  ['GET', '/console/map-landmarks'],
  ['POST', '/console/map-landmarks'],
  ['PATCH', '/console/map-landmarks/:id'],
  ['DELETE', '/console/map-landmarks/:id'],
  ['GET', '/console/home-background'],
  ['PATCH', '/console/home-background'],
  ['GET', '/console/tags'],
  ['POST', '/console/tags'],
  ['PATCH', '/console/tags/:id'],
  ['GET', '/console/topics'],
  ['POST', '/console/topics'],
  ['PATCH', '/console/topics/:key'],
  ['GET', '/console/exhibitions'],
  ['POST', '/console/exhibitions'],
  ['PATCH', '/console/exhibitions/:id'],
  ['GET', '/console/exhibitions/:id/items'],
  ['POST', '/console/exhibitions/:id/items'],
  ['PATCH', '/console/exhibitions/:id/items/:itemId'],
  ['DELETE', '/console/exhibitions/:id/items/:itemId'],
  // C4 站点运营：公告 6 + AI 内容 2 + 公开消费 1 = 9 条
  ['GET', '/console/announcements'],
  ['POST', '/console/announcements'],
  ['PATCH', '/console/announcements/:id'],
  ['POST', '/console/announcements/:id/publish'],
  ['POST', '/console/announcements/:id/unpublish'],
  ['DELETE', '/console/announcements/:id'],
  ['GET', '/console/ai-content/:key'],
  ['PUT', '/console/ai-content/:key'],
  ['GET', '/announcements'],
  // C5 站点装修：控制台 4 + 公开消费 1 = 5 条
  ['GET', '/site/layout'],
  ['GET', '/console/site-layout'],
  ['PUT', '/console/site-layout/draft'],
  ['POST', '/console/site-layout/publish'],
  ['POST', '/console/site-layout/draft/reset'],
]

describe('mock 路由防漂移守卫', () => {
  it('api 层全部 request() 端点均有 mock 处理器', () => {
    for (const [method, template] of API_ROUTE_MANIFEST) {
      const probe = template
        .replaceAll(':adcode', '370000')
        .replaceAll(':id', '1')
        .replaceAll(':key', 'capabilities')
      expect(matchRoute(method, probe), `${method} ${template} 缺少 mock 处理器`).toBeDefined()
    }
  })
})
