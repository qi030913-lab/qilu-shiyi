import type { AiCitation, AiMessage, EntryDetail, PageResult, EntrySummary } from '@/types'
import { mockRoute } from './registry'
import { mockRegions, provinceRegion } from './data/regions'
import { mockCategories } from './data/categories'
import { mockEntries, mockEntrySummaries } from './data/entries'
import { mockWorks } from './data/works'
import { commentsOf, mockComments } from './data/comments'
import {
  courseSource,
  growthCurve,
  latestNews,
  platformStats,
  relationNetwork,
  worksStats,
} from './data/stats'
import { aiCapabilities, suggestedQuestions } from './data/ai'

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
  const status = ctx.query.get('status') ?? undefined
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
  if (status === 'featured') items = items.filter((e) => e.status === 'featured')
  else if (status === 'published') items = items.filter((e) => e.status === 'published' || e.status === 'featured')
  // 可续写：M1 演示口径——已发布且非精选的条目开放学生续写（阶段 4 由 claims 表驱动）
  else if (status === 'continuation') items = items.filter((e) => e.status === 'published')
  if (order === 'hot') items.sort((a, b) => b.viewCount - a.viewCount)

  return paginate(items, page, pageSize)
})

// M1 投稿写入：不落库，回显结构与 Ninja entries 端点同构（阶段 5 接持久化与审核流）
mockRoute('POST', '/entries', (ctx) => {
  const body = (ctx.body ?? {}) as Record<string, unknown>
  return {
    id: Date.now(),
    status: 'pending',
    createdAt: new Date().toISOString(),
    ...body,
  }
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

mockRoute('GET', '/entries/:id/comments', (ctx) => {
  const id = Number(ctx.params.id)
  if (!mockEntries.some((e) => e.id === id)) throw new MockHttpError(404, '条目不存在', 'entry_not_found')
  // 演示池仅覆盖部分条目；无专属评论时回落到共享池，保证每个详情页都有讨论氛围
  const own = commentsOf(id)
  if (own.length) return own
  return mockComments.slice(0, 2).map((c) => ({ ...c, id: c.id + id * 100, entryId: id }))
})

// M1 评论写入：不落库，回显结构与后端 schema 同构（阶段 5 接 Ninja 持久化）
mockRoute('POST', '/entries/:id/comments', (ctx) => {
  const id = Number(ctx.params.id)
  if (!mockEntries.some((e) => e.id === id)) throw new MockHttpError(404, '条目不存在', 'entry_not_found')
  const body = (ctx.body ?? {}) as { content?: string; author?: string }
  return {
    id: Date.now(),
    entryId: id,
    author: body.author ?? '演示同学',
    role: '济南市历下区实验小学',
    date: new Date().toISOString().slice(0, 10),
    content: body.content ?? '',
    likes: 0,
  }
})

// 教师策展评语：按 id 确定性生成，保证刷新后内容稳定
mockRoute('GET', '/entries/:id/review', (ctx) => {
  const id = Number(ctx.params.id)
  const entry = mockEntries.find((e) => e.id === id)
  if (!entry) throw new MockHttpError(404, '条目不存在', 'entry_not_found')
  const teachers = ['李默教授', '陈知远老师', '孟清和老师']
  const schools = ['山东大学历史文化学院', '山东师范大学文学院', '齐鲁师范学院民俗研究所']
  const idx = id % teachers.length
  return {
    id,
    teacherName: teachers[idx],
    school: schools[idx],
    date: '2026-10-15',
    content: `该条目资料翔实、图文并茂，既有实地调研的一手记录，又能结合历史文献进行梳理，较好地展现了《${entry.title}》的文化内涵与当代价值。建议在后援研究中进一步关注其当代传承与文旅融合发展。`,
  }
})

// ---- 学生成果 ----
mockRoute('GET', '/works', (ctx) => {
  const page = Number(ctx.query.get('page') ?? 1)
  const pageSize = Number(ctx.query.get('pageSize') ?? 9)
  const featured = ctx.query.get('featured')
  const workType = ctx.query.get('workType') ?? undefined
  let items = [...mockWorks]
  if (featured === 'true') items = items.filter((w) => w.featured)
  if (workType) items = items.filter((w) => w.workType === workType)
  return paginate(items, page, pageSize)
})

mockRoute('GET', '/works/stats', () => worksStats)

// ---- 平台看板统计（演示口径，阶段 5 切 /stats 真实聚合）----
mockRoute('GET', '/stats/platform', () => platformStats)
mockRoute('GET', '/news', () => latestNews)
mockRoute('GET', '/stats/growth-curve', () => growthCurve)
mockRoute('GET', '/stats/course-source', () => courseSource)
mockRoute('GET', '/stats/relation-network', () => relationNetwork)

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
mockRoute('GET', '/ai/suggestions', () => suggestedQuestions)
mockRoute('GET', '/ai/capabilities', () => aiCapabilities)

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
