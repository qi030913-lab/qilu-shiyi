import type { AiCitation, AiMessage, EntryDetail, PageResult, EntrySummary } from '@/types'
import { mockRoute } from './registry'
import { mockRegions, provinceRegion } from './data/regions'
import { mockCategories } from './data/categories'
import { mockEntries, mockEntrySummaries } from './data/entries'
import { mockWorks } from './data/works'

function paginate<T>(items: T[], page: number, pageSize: number): PageResult<T> {
  const start = (page - 1) * pageSize
  return { items: items.slice(start, start + pageSize), total: items.length, page, pageSize }
}

// ---- 系统 ----
mockRoute('GET', '/health', () => ({
  status: 'ok',
  service: 'qilu-shiyi (mock)',
  time: new Date().toISOString(),
}))

mockRoute('GET', '/version', () => ({ version: '0.1.0-mock', phase: 'M1' }))

// ---- 地区 ----
mockRoute('GET', '/regions', (ctx) => {
  const parent = Number(ctx.query.get('parentAdcode') ?? 370000)
  if (parent === 370000) return [provinceRegion, ...mockRegions]
  return mockRegions.filter((r) => r.parentAdcode === parent)
})

mockRoute('GET', '/regions/stats', () => {
  // 密度统计：按市聚合条目数（mock 阶段含 district adcode 的归入所属市）
  const cityOf = (adcode: number) => Number(String(adcode).slice(0, 4) + '00')
  const counter = new Map<number, number>()
  mockEntries.forEach((e) => {
    const city = cityOf(e.adcode)
    counter.set(city, (counter.get(city) ?? 0) + 1)
  })
  return mockRegions.map((r) => ({
    adcode: r.adcode,
    name: r.name,
    center: r.center,
    entryCount: counter.get(r.adcode) ?? 0,
  }))
})

mockRoute('GET', '/regions/:adcode/children', (ctx) => {
  const adcode = Number(ctx.params.adcode)
  if (adcode === 370000) return mockRegions
  // 区县边界阶段 2 接入 GeoJSON，mock 先返回空集
  return []
})

mockRoute('GET', '/regions/:adcode/stats', (ctx) => {
  const cityAdcode = Number(ctx.params.adcode)
  const prefix = String(cityAdcode).slice(0, 4)
  const cityName = mockRegions.find((r) => r.adcode === cityAdcode)?.name ?? ''
  // 按区县聚合条目；无条目的区县不返回，地图保留基础填充
  const bucket = new Map<number, { adcode: number; name: string; center: [number, number]; entryCount: number }>()
  mockEntries
    .filter((e) => String(e.adcode).startsWith(prefix) && e.adcode !== cityAdcode)
    .forEach((e) => {
      const name = e.regionName.startsWith(cityName) ? e.regionName.slice(cityName.length) : e.regionName
      const prev = bucket.get(e.adcode)
      if (prev) prev.entryCount += 1
      else bucket.set(e.adcode, { adcode: e.adcode, name, center: e.location, entryCount: 1 })
    })
  return [...bucket.values()]
})

// ---- 分类 ----
mockRoute('GET', '/categories', () =>
  mockCategories.map((c) => ({
    ...c,
    count: mockEntries.filter((e) => e.categoryKey === c.key).length,
  })),
)

// ---- 条目 ----
mockRoute('GET', '/entries', (ctx) => {
  const page = Number(ctx.query.get('page') ?? 1)
  const pageSize = Number(ctx.query.get('pageSize') ?? 9)
  const keyword = ctx.query.get('keyword')?.trim()
  const categoryKey = ctx.query.get('categoryKey') ?? undefined
  const adcode = ctx.query.get('adcode') ? Number(ctx.query.get('adcode')) : undefined
  const tag = ctx.query.get('tag') ?? undefined
  const order = ctx.query.get('order') ?? 'latest'

  let items: EntrySummary[] = [...mockEntrySummaries]
  if (keyword) {
    const kw = keyword.toLowerCase()
    items = items.filter(
      (e) =>
        e.title.toLowerCase().includes(kw) ||
        e.summary.toLowerCase().includes(kw) ||
        e.tags.some((t) => t.includes(keyword)) ||
        e.regionName.includes(keyword),
    )
  }
  if (categoryKey) items = items.filter((e) => e.categoryKey === categoryKey)
  if (adcode) {
    // 选市时同时匹配下辖区县（adcode 前四位相同）
    const prefix = String(adcode).slice(0, 4)
    items = items.filter((e) => String(e.adcode).startsWith(prefix))
  }
  if (tag) items = items.filter((e) => e.tags.includes(tag))
  if (order === 'hot') items.sort((a, b) => b.viewCount - a.viewCount)

  return paginate(items, page, pageSize)
})

mockRoute('GET', '/entries/:id', (ctx) => {
  const entry = mockEntries.find((e) => e.id === Number(ctx.params.id))
  if (!entry) throw new MockHttpError(404, '条目不存在', 'entry_not_found')
  return entry
})

mockRoute('GET', '/entries/:id/related', (ctx) => {
  const entry = mockEntries.find((e) => e.id === Number(ctx.params.id))
  if (!entry) throw new MockHttpError(404, '条目不存在', 'entry_not_found')
  return entry.relatedIds
    .map((id) => mockEntrySummaries.find((s) => s.id === id))
    .filter((s): s is EntrySummary => Boolean(s))
})

// ---- 学生成果 ----
mockRoute('GET', '/works', (ctx) => {
  const page = Number(ctx.query.get('page') ?? 1)
  const pageSize = Number(ctx.query.get('pageSize') ?? 9)
  const featured = ctx.query.get('featured')
  let items = [...mockWorks]
  if (featured === 'true') items = items.filter((w) => w.featured)
  return paginate(items, page, pageSize)
})

// ---- 认证（mock：不校验密码，发演示 token）----
mockRoute('POST', '/auth/login', (ctx) => {
  const body = (ctx.body ?? {}) as { username?: string }
  return {
    token: `mock-token-${body.username ?? 'student'}`,
    user: {
      id: 1,
      username: body.username ?? 'demo_student',
      displayName: '演示同学',
      role: 'student',
      school: '济南市历下区实验小学',
      className: '六年级（1）班',
    },
  }
})

mockRoute('POST', '/auth/register', (ctx) => {
  const body = (ctx.body ?? {}) as { username?: string }
  return {
    token: `mock-token-${body.username ?? 'new'}`,
    user: { id: 2, username: body.username ?? 'new_user', displayName: '新同学', role: 'student' },
  }
})

mockRoute('GET', '/users/me', () => ({
  id: 1,
  username: 'demo_student',
  displayName: '演示同学',
  role: 'student',
  school: '济南市历下区实验小学',
  className: '六年级（1）班',
}))

// ---- AI 助手：关键词匹配 mock 回复引擎（阶段 6 替换为后端服务）----
mockRoute('POST', '/ai/conversations/messages', (ctx) => {
  const body = (ctx.body ?? {}) as { content?: string }
  const question = body.content ?? ''
  const hits = mockEntries
    .filter(
      (e) =>
        e.title.includes(question) ||
        e.tags.some((t) => question.includes(t)) ||
        [...question].some((ch) => ch.length === 1 && e.title.includes(ch) && /[一-龥]/.test(ch)),
    )
    .slice(0, 3)

  const picked: EntryDetail[] = hits.length
    ? hits
    : [...mockEntries].sort((a, b) => b.viewCount - a.viewCount).slice(0, 2)

  const citations: AiCitation[] = picked.map((e) => ({
    entryId: e.id,
    title: e.title,
    regionName: e.regionName,
  }))
  const answer =
    `关于“${question || '齐鲁乡土文化'}”，平台资料显示：\n` +
    picked.map((e, i) => `${i + 1}. 《${e.title}》——${e.summary}`).join('\n') +
    '\n\n（当前为 M1 模拟回复，正式版将接入 AI 服务并标注条目出处。）'

  const message: AiMessage = {
    id: Date.now(),
    role: 'assistant',
    content: answer,
    citations,
    createdAt: new Date().toISOString(),
  }
  return { message }
})

export class MockHttpError extends Error {
  status: number
  code: string
  constructor(status: number, message: string, code: string) {
    super(message)
    this.status = status
    this.code = code
  }
}
