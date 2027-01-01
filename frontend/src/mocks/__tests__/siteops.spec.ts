import { describe, expect, it } from 'vitest'
import { mockRequest } from '@/mocks'
import type {
  AiContentSetting,
  Announcement,
  AuditLog,
  NewsItem,
  PageResult,
  PublicAnnouncement,
} from '@/types'

// C4 站点运营 mock 通道。同文件内内存池共享且写操作累积，断言按顺序编写，收尾删除探针行。
describe('C4 站点运营 mock 通道·公告', () => {
  it('新建默认草稿带作者；标题/正文/状态/时间窗错误码与后端一一对齐', async () => {
    const created = await mockRequest<Announcement>('/console/announcements', {
      method: 'POST',
      body: { title: 'C4探针公告-新建', content: '正文内容' },
    })
    expect(created.status).toBe('draft')
    expect(created.authorName).toBe('平台管理员')
    expect(created.isPinned).toBe(false)

    await expect(
      mockRequest('/console/announcements', { method: 'POST', body: { title: ' ', content: 'x' } }),
    ).rejects.toMatchObject({ status: 422, code: 'announcement_title_required' })
    await expect(
      mockRequest('/console/announcements', { method: 'POST', body: { title: 't', content: ' ' } }),
    ).rejects.toMatchObject({ status: 422, code: 'announcement_content_required' })
    await expect(
      mockRequest('/console/announcements', {
        method: 'POST',
        body: { title: 't', content: 'c', status: 'archived' },
      }),
    ).rejects.toMatchObject({ status: 422, code: 'announcement_status_invalid' })

    const future = new Date(Date.now() + 2 * 86_400_000).toISOString()
    const past = new Date(Date.now() - 86_400_000).toISOString()
    await expect(
      mockRequest('/console/announcements', {
        method: 'POST',
        body: { title: 't', content: 'c', publishAt: future, expireAt: past },
      }),
    ).rejects.toMatchObject({ status: 422, code: 'announcement_date_invalid' })
  })

  it('关键词检索 + PATCH 落 changes 审计；空体 422、未知 id 404', async () => {
    const page = await mockRequest<PageResult<Announcement>>(
      '/console/announcements?keyword=C4探针公告&pageSize=50',
    )
    expect(page.total).toBe(1)
    const target = page.items[0]

    const patched = await mockRequest<Announcement>(`/console/announcements/${target.id}`, {
      method: 'PATCH',
      body: { title: 'C4探针公告-改名', isPinned: true, publishAt: null },
    })
    expect(patched.title).toBe('C4探针公告-改名')
    expect(patched.isPinned).toBe(true)
    expect(patched.publishAt).toBeNull()

    const logs = await mockRequest<PageResult<AuditLog>>(
      '/console/audit-logs?action=announcement_update&pageSize=100',
    )
    expect(logs.items.some((l) => l.targetId === String(target.id))).toBe(true)

    await expect(
      mockRequest(`/console/announcements/${target.id}`, { method: 'PATCH', body: {} }),
    ).rejects.toMatchObject({ status: 422, code: 'empty_update' })
    await expect(
      mockRequest('/console/announcements/999999', { method: 'PATCH', body: { title: 'x' } }),
    ).rejects.toMatchObject({ status: 404, code: 'announcement_not_found' })
  })

  it('公开可见集：草稿/未生效/已过期剔除，置顶排第一，出参为公开子集 schema', async () => {
    const now = new Date()
    const future = new Date(now.getTime() + 86_400_000).toISOString()
    const past = new Date(now.getTime() - 86_400_000).toISOString()
    const create = (body: Record<string, unknown>) =>
      mockRequest<Announcement>('/console/announcements', { method: 'POST', body })

    const draft = await create({ title: 'C4探针-草稿', content: 'x', status: 'draft' })
    const pinned = await create({
      title: 'C4探针-置顶已发布',
      content: 'x',
      status: 'published',
      isPinned: true,
    })
    await create({ title: 'C4探针-未到生效', content: 'x', status: 'published', publishAt: future })
    await create({ title: 'C4探针-已过期', content: 'x', status: 'published', expireAt: past })

    const pub = await mockRequest<PublicAnnouncement[]>('/announcements')
    const titles = pub.map((a) => a.title)
    expect(titles[0]).toBe(pinned.title)
    expect(titles).not.toContain(draft.title)
    expect(titles).not.toContain('C4探针-未到生效')
    expect(titles).not.toContain('C4探针-已过期')
    expect(
      pub.every((a) => Object.keys(a).sort().join(',') === 'content,createdAt,id,isPinned,publishAt,title'),
    ).toBe(true)

    // mock 通道无登录态：preview 直接返回全集（403 由真实后端 + 路由守卫负责）
    const preview = await mockRequest<PublicAnnouncement[]>('/announcements?preview=1')
    expect(preview.some((a) => a.title === draft.title)).toBe(true)
  })

  it('发布幂等：重复发布不新增审计；下架回草稿；删除后 404', async () => {
    const page = await mockRequest<PageResult<Announcement>>(
      '/console/announcements?keyword=C4探针公告-改名&pageSize=10',
    )
    const id = page.items[0].id

    const published = await mockRequest<Announcement>(`/console/announcements/${id}/publish`, {
      method: 'POST',
    })
    expect(published.status).toBe('published')
    const logsBefore = await mockRequest<PageResult<AuditLog>>(
      '/console/audit-logs?action=announcement_publish&pageSize=100',
    )
    const countBefore = logsBefore.items.filter((l) => l.targetId === String(id)).length
    await mockRequest(`/console/announcements/${id}/publish`, { method: 'POST' })
    const logsAfter = await mockRequest<PageResult<AuditLog>>(
      '/console/audit-logs?action=announcement_publish&pageSize=100',
    )
    expect(logsAfter.items.filter((l) => l.targetId === String(id)).length).toBe(countBefore)

    const unpublished = await mockRequest<Announcement>(`/console/announcements/${id}/unpublish`, {
      method: 'POST',
    })
    expect(unpublished.status).toBe('draft')

    const deleted = await mockRequest<{ code: string }>(`/console/announcements/${id}`, {
      method: 'DELETE',
    })
    expect(deleted.code).toBe('ok')
    await expect(
      mockRequest(`/console/announcements/${id}`, { method: 'DELETE' }),
    ).rejects.toMatchObject({ status: 404, code: 'announcement_not_found' })
  })

  it('/news 合并置顶公告：ochre 圆点 + type 判别，草稿不入流，上限 5 条', async () => {
    await mockRequest<Announcement>('/console/announcements', {
      method: 'POST',
      body: { title: 'C4探针新闻-置顶', content: 'x', status: 'published', isPinned: true },
    })
    await mockRequest<Announcement>('/console/announcements', {
      method: 'POST',
      body: { title: 'C4探针新闻-草稿', content: 'x', status: 'draft' },
    })

    const news = await mockRequest<NewsItem[]>('/news')
    expect(news.length).toBeLessThanOrEqual(5)
    expect(news[0].title).toBe('C4探针新闻-置顶')
    expect(news[0].dot).toBe('ochre')
    expect(news[0].type).toBe('announcement')
    expect(news.some((n) => n.title === 'C4探针新闻-草稿')).toBe(false)
  })

  it('收尾：删除全部探针公告，公告池与 /news 复位', async () => {
    const page = await mockRequest<PageResult<Announcement>>(
      '/console/announcements?pageSize=100',
    )
    for (const row of page.items) {
      await mockRequest(`/console/announcements/${row.id}`, { method: 'DELETE' })
    }
    const empty = await mockRequest<PublicAnnouncement[]>('/announcements')
    expect(empty).toEqual([])
    const news = await mockRequest<NewsItem[]>('/news')
    expect(news).toHaveLength(5)
    expect(news.every((n) => n.type !== 'announcement')).toBe(true)
  })
})

describe('C4 站点运营 mock 通道·AI 运营内容', () => {
  it('迁移播种等价：5 张能力卡、4 组提问，无修改人', async () => {
    const cap = await mockRequest<AiContentSetting>('/console/ai-content/capabilities')
    const sug = await mockRequest<AiContentSetting>('/console/ai-content/suggested_questions')
    expect(cap.payload).toHaveLength(5)
    expect(cap.updatedByName).toBeNull()
    expect(sug.payload).toHaveLength(4)
  })

  it('未知 key GET/PUT 均 404；三类非法载荷 422 ai_payload_invalid', async () => {
    await expect(mockRequest('/console/ai-content/not_exist')).rejects.toMatchObject({
      status: 404,
      code: 'ai_content_key_not_found',
    })
    await expect(
      mockRequest('/console/ai-content/not_exist', { method: 'PUT', body: { payload: [] } }),
    ).rejects.toMatchObject({ status: 404, code: 'ai_content_key_not_found' })

    await expect(
      mockRequest('/console/ai-content/suggested_questions', {
        method: 'PUT',
        body: { payload: [] },
      }),
    ).rejects.toMatchObject({ status: 422, code: 'ai_payload_invalid' })
    await expect(
      mockRequest('/console/ai-content/suggested_questions', {
        method: 'PUT',
        body: { payload: [{ group: 'g', questions: [] }] },
      }),
    ).rejects.toMatchObject({ status: 422, code: 'ai_payload_invalid' })
    await expect(
      mockRequest('/console/ai-content/capabilities', {
        method: 'PUT',
        body: { payload: [{ key: 'x', title: 't' }] },
      }),
    ).rejects.toMatchObject({ status: 422, code: 'ai_payload_invalid' })
  })

  it('合法整存：修改人落管理员、审计 target_id 存 key，公开 /ai/suggestions DB 优先读到新内容', async () => {
    const nextPayload = [{ group: '探针分组', questions: ['探针问题 A', '探针问题 B'] }]
    const saved = await mockRequest<AiContentSetting>('/console/ai-content/suggested_questions', {
      method: 'PUT',
      body: { payload: nextPayload },
    })
    expect(saved.updatedByName).toBe('平台管理员')
    expect(saved.payload).toEqual(nextPayload)

    const logs = await mockRequest<PageResult<AuditLog>>(
      '/console/audit-logs?action=ai_content_update&pageSize=100',
    )
    expect(logs.items.some((l) => l.targetType === 'ai_content' && l.targetId === 'suggested_questions')).toBe(true)

    // 公开端点经内容池读取（DB 优先等价），能力卡 key 不受影响
    const pub = await mockRequest<unknown[]>('/ai/suggestions')
    expect(pub).toEqual(nextPayload)
    const caps = await mockRequest<unknown[]>('/ai/capabilities')
    expect(caps).toHaveLength(5)
  })
})
