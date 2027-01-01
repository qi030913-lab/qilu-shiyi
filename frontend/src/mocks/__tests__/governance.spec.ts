import { describe, expect, it } from 'vitest'
import { mockRequest } from '@/mocks'
import { mockUploadImage } from '@/mocks/upload'
import type {
  AuditLog,
  Category,
  ConsoleCategory,
  ConsoleEntry,
  ConsoleExhibition,
  ConsoleExhibitionItem,
  ConsoleRelation,
  ConsoleTag,
  ConsoleTopic,
  PageResult,
} from '@/types'

// C3 内容治理 mock 通道。注意：同文件内内存池共享且写操作累积，断言按顺序编写。
describe('C3 内容治理 mock 通道·条目', () => {
  it('GET /console/entries 默认隐藏软删，includeDeleted 才含 9104 探针', async () => {
    const visible = await mockRequest<PageResult<ConsoleEntry>>('/console/entries?page=1&pageSize=50')
    expect(visible.total).toBe(17) // 14 公开条目 + 3 条未删探针
    expect(visible.items.some((e) => e.id === 9104)).toBe(false)
    expect(visible.items.some((e) => e.id === 9101 && e.status === 'pending')).toBe(true)

    const all = await mockRequest<PageResult<ConsoleEntry>>(
      '/console/entries?page=1&pageSize=50&includeDeleted=true',
    )
    expect(all.total).toBe(18)
    const deleted = all.items.find((e) => e.id === 9104)
    expect(deleted?.deleted).toBe(true)
  })

  it('条目检索：关键词/状态/分类过滤，未知状态 422 unknown_status', async () => {
    const pending = await mockRequest<PageResult<ConsoleEntry>>('/console/entries?status=pending&pageSize=50')
    expect(pending.items.every((e) => e.status === 'pending')).toBe(true)
    expect(pending.items.some((e) => e.id === 9101)).toBe(true)

    const festival = await mockRequest<PageResult<ConsoleEntry>>(
      '/console/entries?categoryKey=festival&pageSize=50',
    )
    expect(festival.items.every((e) => e.categoryKey === 'festival')).toBe(true)

    const hit = await mockRequest<PageResult<ConsoleEntry>>('/console/entries?keyword=庙会&pageSize=50')
    expect(hit.items.some((e) => e.id === 9101)).toBe(true)

    await expect(mockRequest('/console/entries?status=frozen')).rejects.toMatchObject({
      status: 422,
      code: 'unknown_status',
    })
  })

  it('PATCH 条目直编落 changes 审计；空体/未知分类/软删态/404 各有结构化错误', async () => {
    const updated = await mockRequest<ConsoleEntry>('/console/entries/9101', {
      method: 'PATCH',
      body: { title: '【治理演示】待审核的庙会采风条目（已直编）', tags: ['庙会', '采风', '新增标签'] },
    })
    expect(updated.title).toContain('已直编')
    expect(updated.tags).toEqual(['庙会', '采风', '新增标签'])

    const logs = await mockRequest<PageResult<AuditLog>>(
      '/console/audit-logs?action=entry_update&pageSize=100',
    )
    const mine = logs.items.find((l) => l.targetId === '9101')
    expect(mine).toBeDefined()
    expect((mine!.detail as { changes: { tags: { to: string[] } } }).changes.tags.to).toContain('新增标签')

    await expect(mockRequest('/console/entries/9101', { method: 'PATCH', body: {} })).rejects.toMatchObject({
      status: 422,
      code: 'empty_update',
    })
    await expect(
      mockRequest('/console/entries/9101', { method: 'PATCH', body: { categoryKey: 'not_a_category' } }),
    ).rejects.toMatchObject({ status: 422, code: 'unknown_category' })
    // 9104 出生即软删
    await expect(
      mockRequest('/console/entries/9104', { method: 'PATCH', body: { title: '试图编辑已删条目' } }),
    ).rejects.toMatchObject({ status: 409, code: 'entry_deleted' })
    await expect(
      mockRequest('/console/entries/999999', { method: 'PATCH', body: { title: 'x' } }),
    ).rejects.toMatchObject({ status: 404, code: 'entry_not_found' })
  })

  it('软删 → 重复软删 409 → 恢复 → 重复恢复 409 全生命周期', async () => {
    const deleted = await mockRequest<ConsoleEntry>('/console/entries/9103/soft-delete', { method: 'POST' })
    expect(deleted.deleted).toBe(true)

    const hidden = await mockRequest<PageResult<ConsoleEntry>>('/console/entries?pageSize=50')
    expect(hidden.items.some((e) => e.id === 9103)).toBe(false)

    await expect(mockRequest('/console/entries/9103/soft-delete', { method: 'POST' })).rejects.toMatchObject({
      status: 409,
      code: 'entry_already_deleted',
    })

    const restored = await mockRequest<ConsoleEntry>('/console/entries/9103/restore', { method: 'POST' })
    expect(restored.deleted).toBe(false)
    await expect(mockRequest('/console/entries/9103/restore', { method: 'POST' })).rejects.toMatchObject({
      status: 409,
      code: 'entry_not_deleted',
    })

    const logs = await mockRequest<PageResult<AuditLog>>(
      '/console/audit-logs?targetType=entry&pageSize=100',
    )
    const actions = logs.items.filter((l) => l.targetId === '9103').map((l) => l.action)
    expect(actions).toContain('entry_soft_delete')
    expect(actions).toContain('entry_restore')
  })

  it('策展评语 upsert：首建带 created 审计，空内容 422，越界评分 422，重复保存覆盖', async () => {
    const first = await mockRequest('/console/entries/9102/reviews', {
      method: 'POST',
      body: { content: '录音资料珍贵，建议补充方言对照文本', rating: 4, isPublished: false },
    })
    expect(first).toMatchObject({ entryId: 9102, rating: 4, isPublished: false })

    const again = await mockRequest<{ id: number; content: string }>('/console/entries/9102/reviews', {
      method: 'POST',
      body: { content: '评语已修订：优先补充音标', rating: 5 },
    })
    expect(again.id).toBe((first as { id: number }).id) // 同管理员同条目覆盖，不新增行
    expect(again.content).toContain('已修订')

    await expect(
      mockRequest('/console/entries/9102/reviews', { method: 'POST', body: { content: '   ' } }),
    ).rejects.toMatchObject({ status: 422, code: 'review_content_required' })
    await expect(
      mockRequest('/console/entries/9102/reviews', { method: 'POST', body: { content: '评分越界', rating: 6 } }),
    ).rejects.toMatchObject({ status: 422, code: 'review_rating_invalid' })
  })
})

describe('C3 内容治理 mock 通道·人工关系边', () => {
  it('GET 支持 entryId 过滤且补齐条目标题', async () => {
    const edges = await mockRequest<ConsoleRelation[]>('/console/relations?entryId=3')
    expect(edges.length).toBeGreaterThan(0)
    expect(edges.every((r) => r.fromEntryId === 3)).toBe(true)
    expect(edges.some((r) => r.relationType === 'continuation' && r.toEntryId === 4)).toBe(true)
    expect(edges[0].fromTitle).toBeTruthy()
  })

  it('人工边创建/重复 409/类型禁限 422/自环 422/未知端点 422', async () => {
    const created = await mockRequest<ConsoleRelation>('/console/relations', {
      method: 'POST',
      body: { fromEntryId: 1, toEntryId: 2, relationType: 'continuation', weight: 2 },
    })
    expect(created).toMatchObject({ fromEntryId: 1, toEntryId: 2, relationType: 'continuation', weight: 2 })

    await expect(
      mockRequest('/console/relations', {
        method: 'POST',
        body: { fromEntryId: 1, toEntryId: 2, relationType: 'continuation' },
      }),
    ).rejects.toMatchObject({ status: 409, code: 'relation_exists' })
    await expect(
      mockRequest('/console/relations', {
        method: 'POST',
        body: { fromEntryId: 1, toEntryId: 2, relationType: 'related' },
      }),
    ).rejects.toMatchObject({ status: 422, code: 'relation_type_not_allowed' })
    await expect(
      mockRequest('/console/relations', {
        method: 'POST',
        body: { fromEntryId: 1, toEntryId: 1, relationType: 'origin' },
      }),
    ).rejects.toMatchObject({ status: 422, code: 'relation_self_loop' })
    await expect(
      mockRequest('/console/relations', {
        method: 'POST',
        body: { fromEntryId: 999999, toEntryId: 2, relationType: 'origin' },
      }),
    ).rejects.toMatchObject({ status: 422, code: 'from_entry_not_found' })
  })

  it('删除：种子边 409 relation_seed_owned，人工边可删且再删 404，并留审计', async () => {
    const all = await mockRequest<ConsoleRelation[]>('/console/relations')
    const seedEdge = all.find((r) => r.relationType === 'related')
    expect(seedEdge).toBeDefined()
    await expect(mockRequest(`/console/relations/${seedEdge!.id}`, { method: 'DELETE' })).rejects.toMatchObject({
      status: 409,
      code: 'relation_seed_owned',
    })

    const manual = all.find((r) => r.fromEntryId === 1 && r.toEntryId === 2 && r.relationType === 'continuation')
    expect(manual).toBeDefined()
    const ok = await mockRequest<{ code: string }>(`/console/relations/${manual!.id}`, { method: 'DELETE' })
    expect(ok.code).toBe('ok')
    await expect(mockRequest(`/console/relations/${manual!.id}`, { method: 'DELETE' })).rejects.toMatchObject({
      status: 404,
      code: 'relation_not_found',
    })

    const logs = await mockRequest<PageResult<AuditLog>>(
      '/console/audit-logs?action=relation_delete&pageSize=100',
    )
    expect(logs.items.some((l) => l.targetId === '1')).toBe(true)
  })
})

describe('C3 内容治理 mock 通道·分类词表', () => {
  it('分类：七类种子 + 创建 + 键/名冲突 409 + PATCH 启停排序与父级自挂 422', async () => {
    const categories = await mockRequest<ConsoleCategory[]>('/console/categories')
    expect(categories).toHaveLength(7)
    expect(categories.every((c) => typeof c.entryCount === 'number')).toBe(true)

    const created = await mockRequest<ConsoleCategory>('/console/categories', {
      method: 'POST',
      body: { key: 'c3_demo_cat', label: 'C3 演示分类', subtitle: '测试用', sortOrder: 99 },
    })
    expect(created).toMatchObject({ key: 'c3_demo_cat', isActive: true, sortOrder: 99 })

    await expect(
      mockRequest('/console/categories', {
        method: 'POST',
        body: { key: 'c3_demo_cat', label: '另一个名字' },
      }),
    ).rejects.toMatchObject({ status: 409, code: 'category_key_exists' })
    await expect(
      mockRequest('/console/categories', { method: 'POST', body: { key: 'c3_demo_cat_2', label: 'C3 演示分类' } }),
    ).rejects.toMatchObject({ status: 409, code: 'category_label_exists' })
    await expect(
      mockRequest('/console/categories', { method: 'POST', body: { key: ' ', label: 'x' } }),
    ).rejects.toMatchObject({ status: 422, code: 'category_key_required' })

    const patched = await mockRequest<ConsoleCategory>('/console/categories/c3_demo_cat', {
      method: 'PATCH',
      body: { label: 'C3 演示分类（改）', isActive: false, parentKey: 'festival' },
    })
    expect(patched.label).toContain('改')
    expect(patched.isActive).toBe(false)
    expect(patched.parentKey).toBe('festival')

    await expect(
      mockRequest('/console/categories/c3_demo_cat', {
        method: 'PATCH',
        body: { parentKey: 'c3_demo_cat' },
      }),
    ).rejects.toMatchObject({ status: 422, code: 'category_parent_self' })
    await expect(
      mockRequest('/console/categories/missing_cat', { method: 'PATCH', body: { label: 'x' } }),
    ).rejects.toMatchObject({ status: 404, code: 'category_not_found' })
  })

  it('首页分类入口：封面媒体校验 422、设置/清空 coverUrl 与公开 /categories 同源', async () => {
    const media = await mockUploadImage(new File(['cover'], 'cat.jpg', { type: 'image/jpeg' }))
    await expect(
      mockRequest('/console/categories/festival', { method: 'PATCH', body: { coverImageId: 999999 } }),
    ).rejects.toMatchObject({ status: 422, code: 'media_not_found' })

    const updated = await mockRequest<ConsoleCategory>('/console/categories/festival', {
      method: 'PATCH',
      body: { coverImageId: media.id, subtitle: '运营探针描述' },
    })
    expect(updated.coverImageId).toBe(media.id)
    expect(updated.coverUrl).toBe(media.url)

    const pub = await mockRequest<Category[]>('/categories')
    const festival = pub.find((c) => c.key === 'festival')
    expect(festival?.subtitle).toBe('运营探针描述')
    expect(festival?.coverUrl).toBe(media.url)

    const cleared = await mockRequest<ConsoleCategory>('/console/categories/festival', {
      method: 'PATCH',
      body: { coverImageId: null },
    })
    expect(cleared.coverImageId).toBeNull()
    expect(cleared.coverUrl).toBeNull()
    const after = (await mockRequest<Category[]>('/categories')).find((c) => c.key === 'festival')
    expect(after?.coverUrl).toBeNull()
  })

  it('标签：创建/重名 409/改名联动条目 tags/404 与空名 422', async () => {
    const before = await mockRequest<ConsoleTag[]>('/console/tags')
    const created = await mockRequest<ConsoleTag>('/console/tags', {
      method: 'POST',
      body: { name: 'c3_独有标签' },
    })
    expect(created.name).toBe('c3_独有标签')

    await expect(
      mockRequest('/console/tags', { method: 'POST', body: { name: 'c3_独有标签' } }),
    ).rejects.toMatchObject({ status: 409, code: 'tag_exists' })

    const renamed = await mockRequest<ConsoleTag>(`/console/tags/${created.id}`, {
      method: 'PATCH',
      body: { name: 'c3_独有标签（改名）' },
    })
    expect(renamed.name).toContain('改名')

    // 改名联动：9101 直编时写入过「新增标签」，对它改名后条目出口同步变化
    const fresh = (await mockRequest<ConsoleTag[]>('/console/tags')).find((t) => t.name === '新增标签')
    expect(fresh).toBeDefined()
    await mockRequest(`/console/tags/${fresh!.id}`, { method: 'PATCH', body: { name: '新增标签（联动）' } })
    const entry = (await mockRequest<PageResult<ConsoleEntry>>(
      '/console/entries?keyword=已直编&pageSize=10',
    )).items[0]
    expect(entry.tags).toContain('新增标签（联动）')

    await expect(
      mockRequest('/console/tags/999999', { method: 'PATCH', body: { name: 'x' } }),
    ).rejects.toMatchObject({ status: 404, code: 'tag_not_found' })
    await expect(
      mockRequest(`/console/tags/${created.id}`, { method: 'PATCH', body: { name: '  ' } }),
    ).rejects.toMatchObject({ status: 422, code: 'tag_name_required' })
    expect((await mockRequest<ConsoleTag[]>('/console/tags')).length).toBe(before.length + 1)
  })

  it('专题：三种子 + 创建/键冲突 409/PATCH 启停排序/404', async () => {
    const topics = await mockRequest<ConsoleTopic[]>('/console/topics')
    expect(topics).toHaveLength(3)
    expect(topics.find((t) => t.key === 'rural_memory')?.isActive).toBe(false)

    const created = await mockRequest<ConsoleTopic>('/console/topics', {
      method: 'POST',
      body: { key: 'c3_demo_topic', label: 'C3 演示专题', sortOrder: 7 },
    })
    expect(created.sortOrder).toBe(7)
    await expect(
      mockRequest('/console/topics', { method: 'POST', body: { key: 'c3_demo_topic', label: '重复键' } }),
    ).rejects.toMatchObject({ status: 409, code: 'topic_key_exists' })

    const patched = await mockRequest<ConsoleTopic>('/console/topics/c3_demo_topic', {
      method: 'PATCH',
      body: { label: 'C3 演示专题（改）', isActive: false, sortOrder: 8 },
    })
    expect(patched).toMatchObject({ isActive: false, sortOrder: 8 })

    await expect(
      mockRequest('/console/topics/missing_topic', { method: 'PATCH', body: { label: 'x' } }),
    ).rejects.toMatchObject({ status: 404, code: 'topic_not_found' })
  })
})

describe('C3 内容治理 mock 通道·数字展览', () => {
  it('展览列表与实时展项计数', async () => {
    const list = await mockRequest<ConsoleExhibition[]>('/console/exhibitions')
    expect(list).toHaveLength(2)
    // GET 按 id 倒序：id 2 在前
    expect(list[0].id).toBe(2)
    expect(list.find((x) => x.id === 1)?.itemCount).toBe(3)
    expect(list.find((x) => x.id === 2)?.itemCount).toBe(1)
  })

  it('创建展览：标题/状态/档期/策展人校验，成功落审计', async () => {
    const created = await mockRequest<ConsoleExhibition>('/console/exhibitions', {
      method: 'POST',
      body: {
        title: '【测试】C3 临时展览',
        description: 'mock 通道临时展',
        status: 'draft',
        curatorId: 9002,
        startedAt: '2027-01-01',
        endedAt: '2027-03-01',
      },
    })
    expect(created.id).toBe(3)
    expect(created.curatorName).toBe('王明远')

    await expect(
      mockRequest('/console/exhibitions', { method: 'POST', body: { title: ' ' } }),
    ).rejects.toMatchObject({ status: 422, code: 'exhibition_title_required' })
    await expect(
      mockRequest('/console/exhibitions', { method: 'POST', body: { title: '非法状态展', status: 'frozen' } }),
    ).rejects.toMatchObject({ status: 422, code: 'exhibition_status_invalid' })
    await expect(
      mockRequest('/console/exhibitions', {
        method: 'POST',
        body: { title: '档期倒置展', startedAt: '2027-05-01', endedAt: '2027-01-01' },
      }),
    ).rejects.toMatchObject({ status: 422, code: 'exhibition_date_invalid' })
    // 8201 是学生账号，不能当策展人
    await expect(
      mockRequest('/console/exhibitions', { method: 'POST', body: { title: '错策展人展', curatorId: 8201 } }),
    ).rejects.toMatchObject({ status: 422, code: 'curator_invalid' })

    const logs = await mockRequest<PageResult<AuditLog>>(
      '/console/audit-logs?action=exhibition_create&pageSize=100',
    )
    expect(logs.items.some((l) => l.targetId === '3')).toBe(true)
  })

  it('PATCH 展览：状态变更与空体/404/二次档期校验', async () => {
    const patched = await mockRequest<ConsoleExhibition>('/console/exhibitions/3', {
      method: 'PATCH',
      body: { status: 'published' },
    })
    expect(patched.status).toBe('published')

    await expect(mockRequest('/console/exhibitions/3', { method: 'PATCH', body: {} })).rejects.toMatchObject({
      status: 422,
      code: 'empty_update',
    })
    await expect(
      mockRequest('/console/exhibitions/999999', { method: 'PATCH', body: { title: 'x' } }),
    ).rejects.toMatchObject({ status: 404, code: 'exhibition_not_found' })
    await expect(
      mockRequest('/console/exhibitions/3', {
        method: 'PATCH',
        body: { endedAt: '2026-01-01' },
      }),
    ).rejects.toMatchObject({ status: 422, code: 'exhibition_date_invalid' })
  })

  it('展项编排：列表排序 → 加入 → 重复 409/作品不存在 422 → 微调 → 移出 → 再删 404', async () => {
    const items = await mockRequest<ConsoleExhibitionItem[]>('/console/exhibitions/1/items')
    expect(items).toHaveLength(3)
    expect(items.map((i) => i.sortOrder)).toEqual([0, 1, 2])

    const added = await mockRequest<ConsoleExhibitionItem>('/console/exhibitions/1/items', {
      method: 'POST',
      body: { workId: 2, note: '收尾展项' },
    })
    expect(added.sortOrder).toBe(3) // 留空排到队尾
    expect(added.workTitle).toBeTruthy()

    await expect(
      mockRequest('/console/exhibitions/1/items', { method: 'POST', body: { workId: 1 } }),
    ).rejects.toMatchObject({ status: 409, code: 'exhibition_item_exists' })
    await expect(
      mockRequest('/console/exhibitions/1/items', { method: 'POST', body: { workId: 999999 } }),
    ).rejects.toMatchObject({ status: 422, code: 'work_not_found' })

    const tuned = await mockRequest<ConsoleExhibitionItem>(
      `/console/exhibitions/1/items/${added.id}`,
      { method: 'PATCH', body: { sortOrder: 0, note: '改到头位的收尾展项' } },
    )
    expect(tuned.sortOrder).toBe(0)
    expect(tuned.note).toContain('头位')

    const ok = await mockRequest<{ code: string }>(`/console/exhibitions/1/items/${added.id}`, {
      method: 'DELETE',
    })
    expect(ok.code).toBe('ok')
    await expect(
      mockRequest(`/console/exhibitions/1/items/${added.id}`, { method: 'DELETE' }),
    ).rejects.toMatchObject({ status: 404, code: 'exhibition_item_not_found' })

    // 展项数随移出实时回落
    const exhibition = (await mockRequest<ConsoleExhibition[]>('/console/exhibitions')).find((x) => x.id === 1)
    expect(exhibition?.itemCount).toBe(3)
  })
})
