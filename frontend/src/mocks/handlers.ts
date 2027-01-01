import type { PageResult, EntrySummary, ReviewTask, User, UserRole, WatchLevel, Work } from '@/types'
import { mockRoute, type MockContext } from './registry'
import { apaCitation, gbCitation } from '@/utils/citation'
import { mockRegions, provinceRegion } from './data/regions'
import { mockEntries, mockEntrySummaries } from './data/entries'
import { mockWorks } from './data/works'
import { commentsOf, mockComments } from './data/comments'
import {
  courseSource,
  growthCurve,
  platformStats,
  relationNetwork,
  worksStats,
} from './data/stats'
import {
  createMockConversation,
  mockAiConversations,
  mockAsk,
  removeMockConversation,
  toConversationOut,
} from './data/ai'
import {
  mockFavoriteEntries,
  mockMyComments,
  mockMySubmissions,
  mockMyWorks,
  mockNotifications,
} from './data/profile'
import {
  addMockWatchlist,
  buildUsageCurve,
  buildWorkspaceSummary,
  flipReviewTask,
  getMockLearningProfile,
  mockClasses,
  mockClaims,
  mockDifficultTopics,
  mockModerationComments,
  mockQualityDistribution,
  mockReviewTasks,
  mockSubmitTypes,
  mockWatchlist,
  mockWordCloud,
  toReviewTaskDetail,
  type MockReviewTask,
} from './data/workspace'
import {
  appendConsoleAudit,
  buildConsoleSummary,
  MOCK_ADMIN_ID,
  MOCK_ROLES,
  mockAuditLogs,
  mockConsoleUsers,
} from './data/console'
import {
  addGovernRelation,
  buildExhibitionItem,
  createGovernTag,
  EXHIBITION_STATUSES,
  findGovernEntry,
  GOVERN_ENTRY_STATUSES,
  itemsOfExhibition,
  MANUAL_RELATION_TYPES,
  MAX_TAGS_PER_ENTRY,
  mockGovernCategories,
  mockGovernEntries,
  mockGovernExhibitionItems,
  mockGovernExhibitions,
  mockGovernRelations,
  mockGovernReviews,
  mockGovernTags,
  mockGovernTopics,
  nextExhibitionId,
  renameGovernTag,
  SEED_OWNED_RELATION_TYPES,
  tagUsageCount,
  toCategoryOut,
  toExhibitionOut,
  toRelationOut,
  toTopicOut,
  upsertGovernReview,
} from './data/governance'
import {
  AI_CONTENT_KEYS,
  buildMockNews,
  findMockAiContent,
  findMockAnnouncement,
  getMockAiPayload,
  isoNow,
  mockAiContent,
  mockAnnouncements,
  nextAnnouncementId,
  publicMockAnnouncements,
  resolveMockMediaUrl,
  toPublicAnnouncement,
  validateAiPayload,
} from './data/siteops'
import {
  getMockConsoleLayout,
  getPublicMockLayout,
  mockSiteLayout,
  publishMockLayout,
  resetMockDraft,
  saveMockDraft,
  validateMockLayoutTree,
} from './data/siteLayout'
import {
  findMockLandmark,
  listMockLandmarks,
  mockMapLandmarks,
  nextLandmarkId,
  publicMockLandmarks,
} from './data/landmarks'
import {
  getMockConsoleHomeBackground,
  getMockPublicHomeBackground,
  HOME_BG_PRESET_KEYS,
  updateMockHomeBackground,
} from './data/homeBackground'
import type {
  Announcement,
  AnnouncementCreate,
  AnnouncementUpdate,
  CategoryCreate,
  CategoryUpdate,
  ConsoleCategory,
  ConsoleMapLandmark,
  ConsoleEntryUpdate,
  ConsoleExhibition,
  CurationReviewInput,
  EntryStatus,
  ExhibitionCreate,
  ExhibitionItemCreate,
  ExhibitionItemUpdate,
  ExhibitionUpdate,
  HomeBackgroundUpdate,
  MapLandmarkCreate,
  MapLandmarkUpdate,
  RelationCreate,
  SiteLayoutTree,
  TagCreate,
  TagUpdate,
  TopicCreate,
  TopicUpdate,
} from '@/types'
import type { ConsoleUser, ConsoleUserCreate, ConsoleUserUpdate } from '@/types'

function paginate<T>(items: T[], page: number, pageSize: number): PageResult<T> {
  const start = (page - 1) * pageSize
  return { items: items.slice(start, start + pageSize), total: items.length, page, pageSize }
}

// 与后端 BearerAuth 同口径的 mock 鉴权：写操作端点统一先过此关，
// 保证 VITE_USE_MOCK=true 的演示模式不会出现"未登录也能投稿"的假象
function requireAuth(ctx: MockContext): void {
  const auth = ctx.headers?.['Authorization'] ?? ctx.headers?.['authorization'] ?? ''
  if (!auth.toLowerCase().startsWith('bearer ')) {
    throw new MockHttpError(401, '请先登录后再进行此操作', 'unauthorized')
  }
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

// ---------- 地图组件运营（公开：启用中的城市代表图标） ----------
mockRoute('GET', '/regions/landmarks', () => publicMockLandmarks())

// ---------- 首页背景运营（公开） ----------
mockRoute('GET', '/home-background', () => getMockPublicHomeBackground())

mockRoute('GET', '/regions/:adcode/children', async (ctx) => {
  const adcode = Number(ctx.params.adcode)
  if (adcode === 370000) return mockRegions
  // 区县列表与地图下钻同源：直接取市界 GeoJSON 的 feature properties
  if (typeof window === 'undefined') return [] // vitest/node 环境无静态资源，返回空集
  try {
    const resp = await fetch(`/geo/${adcode}_full.json`)
    if (!resp.ok) return []
    const geo = (await resp.json()) as {
      features?: { properties: { adcode: number; name: string; center?: [number, number]; centroid?: [number, number] } }[]
    }
    return (geo.features ?? []).map((f) => ({
      adcode: f.properties.adcode,
      name: f.properties.name,
      level: 'district',
      parentAdcode: adcode,
      center: f.properties.center ?? f.properties.centroid ?? [0, 0],
    }))
  } catch {
    return []
  }
})

mockRoute('GET', '/regions/:adcode/towns', async (ctx) => {
  const adcode = Number(ctx.params.adcode)
  if (typeof window === 'undefined') return [] // vitest/node 环境无静态资源
  try {
    // 与 children 同源：从市界 GeoJSON 取区县短名，再从条目原始地名提取区县名之后的细粒度部分
    const resp = await fetch(`/geo/${Math.floor(adcode / 100) * 100}_full.json`)
    if (!resp.ok) return []
    const geo = (await resp.json()) as {
      features?: { properties: { adcode: number; name: string } }[]
    }
    const district = (geo.features ?? []).find((f) => f.properties.adcode === adcode)
    if (!district) return []
    const anchor = district.properties.name
    const counter = new Map<string, number>()
    mockEntries
      .filter((e) => e.adcode === adcode && e.regionName.includes(anchor))
      .forEach((e) => {
        const idx = e.regionName.indexOf(anchor)
        const tail = e.regionName.slice(idx + anchor.length).trim()
        if (tail) counter.set(tail, (counter.get(tail) ?? 0) + 1)
      })
    return [...counter.entries()]
      .map(([name, entryCount]) => ({ name, entryCount }))
      .sort((a, b) => b.entryCount - a.entryCount || a.name.localeCompare(b.name))
  } catch {
    return []
  }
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
// 公开分类与后台分类词表同池：控制台改标题/描述/封面后，mock 首页分类卡同步可见
mockRoute('GET', '/categories', () =>
  [...mockGovernCategories]
    .filter((c) => c.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.key.localeCompare(b.key))
    .map((c) => ({
      key: c.key,
      label: c.label,
      subtitle: c.subtitle,
      coverUrl: c.coverUrl,
      count: mockEntries.filter((e) => e.categoryKey === c.key).length,
    })),
)

// ---- 条目 ----
// C5：mock 世界没有 EntryTopic 映射表（见 data/governance.ts 专题池注释），
// topicKey 用专题关键词根近似后端 entry_topics M2M 过滤；未知 key 与后端一致落到空页
const MOCK_TOPIC_KEYWORDS: Record<string, string[]> = {
  yellow_river: ['黄河'],
  grand_canal: ['运河'],
  red: ['红色', '沂蒙', '革命'],
}

mockRoute('GET', '/entries', (ctx) => {
  const page = Number(ctx.query.get('page') ?? 1)
  const pageSize = Number(ctx.query.get('pageSize') ?? 9)
  const keyword = ctx.query.get('keyword')?.trim()
  const categoryKey = ctx.query.get('categoryKey') ?? undefined
  const adcode = ctx.query.get('adcode') ? Number(ctx.query.get('adcode')) : undefined
  const regionName = ctx.query.get('regionName')?.trim()
  const tag = ctx.query.get('tag') ?? undefined
  const topicKey = ctx.query.get('topicKey') ?? undefined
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
    // 市级码（xx00）匹配下辖区县（adcode 前四位相同）；区县级码精确匹配
    if (adcode % 100 === 0) {
      const prefix = String(adcode).slice(0, 4)
      items = items.filter((e) => String(e.adcode).startsWith(prefix))
    } else {
      items = items.filter((e) => e.adcode === adcode)
    }
  }
  if (regionName) items = items.filter((e) => e.regionName.includes(regionName))
  if (tag) items = items.filter((e) => e.tags.includes(tag))
  if (topicKey) {
    const roots = MOCK_TOPIC_KEYWORDS[topicKey] ?? []
    items = items.filter((e) =>
      roots.some(
        (kw) =>
          e.title.includes(kw) ||
          e.summary.includes(kw) ||
          e.regionName.includes(kw) ||
          e.tags.some((t) => t.includes(kw)),
      ),
    )
  }
  // 与后端 entries.api.list_entries 同构：queryset 起点即可见集，
  // 除 featured / continuation 外的任何取值（含 published、draft、pending…）都回落到可见状态过滤
  if (status === 'featured') items = items.filter((e) => e.status === 'featured')
  else if (status === 'continuation')
    // 可续写：所有公开可见条目（精选不关闭续写），与后端 create_claim 可见集合同构
    items = items.filter((e) => e.status === 'published' || e.status === 'featured')
  else items = items.filter((e) => e.status === 'published' || e.status === 'featured')
  if (order === 'hot') items.sort((a, b) => b.viewCount - a.viewCount)

  return paginate(items, page, pageSize)
})

// M1 投稿写入：不落库，回显结构与 Ninja entries 端点同构（阶段 5 接持久化与审核流）
mockRoute('POST', '/entries', (ctx) => {
  requireAuth(ctx)
  const body = (ctx.body ?? {}) as Record<string, unknown>
  return {
    id: Date.now(),
    status: 'pending',
    createdAt: new Date().toISOString(),
    ...body,
  }
})

mockRoute('PATCH', '/entries/:id', (ctx) => {
  const id = Number(ctx.params.id)
  const body = (ctx.body ?? {}) as Record<string, unknown>
  const sub = mockMySubmissions.find((e) => e.id === id)
  if (!sub) throw new MockHttpError(404, '条目不存在', 'entry_not_found')
  if (!['draft', 'pending', 'rejected'].includes(sub.status)) {
    throw new MockHttpError(409, '已发布条目不可自助编辑', 'entry_not_editable')
  }
  Object.assign(sub, body)
  if (sub.status === 'draft' || sub.status === 'rejected') sub.status = 'pending'
  return { id, status: sub.status }
})

mockRoute('POST', '/entries/:id/withdraw', (ctx) => {
  const id = Number(ctx.params.id)
  const sub = mockMySubmissions.find((e) => e.id === id)
  if (!sub) throw new MockHttpError(404, '条目不存在', 'entry_not_found')
  if (sub.status !== 'pending') throw new MockHttpError(409, '仅待审核条目可撤回', 'entry_not_pending')
  sub.status = 'draft'
  return { id, status: 'draft' }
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
  if (!body.content?.trim()) throw new MockHttpError(422, '评论内容不能为空', 'comment_required')
  return {
    id: Date.now(),
    entryId: id,
    author: body.author ?? '演示同学',
    role: '济南市历下区实验小学',
    date: new Date().toISOString().slice(0, 10),
    content: body.content.trim(),
    likes: 0,
    userId: 1,
  }
})

mockRoute('DELETE', '/entries/:id/comments/:commentId', (ctx) => {
  const commentId = Number(ctx.params.commentId)
  return { id: commentId, deleted: true }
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

// 点赞 / 收藏：切换式内存标记池，与后端 _toggle_marker 同构（mock 刷新即复位）
const likedEntryIds = new Set<number>()
const favoredEntryIds = new Set<number>()

function toggleEntryMarker(
  marker: Set<number>,
  id: number,
  countField: 'likeCount' | 'favoriteCount',
): { active: boolean; count: number } {
  const entry = mockEntries.find((e) => e.id === id)
  if (!entry) throw new MockHttpError(404, '条目不存在', 'entry_not_found')
  const active = !marker.has(id)
  if (active) {
    marker.add(id)
    entry[countField] += 1
  } else {
    marker.delete(id)
    entry[countField] -= 1
  }
  return { active, count: entry[countField] }
}

mockRoute('POST', '/entries/:id/like', (ctx) =>
  toggleEntryMarker(likedEntryIds, Number(ctx.params.id), 'likeCount'),
)

mockRoute('POST', '/entries/:id/favorite', (ctx) =>
  toggleEntryMarker(favoredEntryIds, Number(ctx.params.id), 'favoriteCount'),
)

// 学生侧续写认领内存池：与后端 Claim 同构（教师审核队列另见 workspace mockClaims）
interface MockClaimItem {
  id: number
  entryId: number
  entryTitle: string
  claimantName: string
  reason: string
  status: 'pending' | 'approved' | 'rejected' | 'closed'
  createdAt: string
}

// 演示同学初始持有 1 条待审核认领，与 /users/me/stats 的 claims:1 口径一致
const mockMyClaims: MockClaimItem[] = [
  {
    id: 6201,
    entryId: mockEntries[0].id,
    entryTitle: mockEntries[0].title,
    claimantName: '演示同学',
    reason: '家乡非遗课题，希望认领后补充家族传承线索。',
    status: 'pending',
    createdAt: '2026-10-13',
  },
]

mockRoute('GET', '/claims', () => mockMyClaims)

mockRoute('POST', '/entries/:id/claims', (ctx) => {
  const id = Number(ctx.params.id)
  const entry = mockEntries.find((e) => e.id === id)
  if (!entry) throw new MockHttpError(404, '条目不存在', 'entry_not_found')
  // 与后端 create_claim 同构：pending/approved 状态下禁止重复申请
  if (mockMyClaims.some((c) => c.entryId === id && (c.status === 'pending' || c.status === 'approved'))) {
    throw new MockHttpError(409, '你已认领该条目，请勿重复申请', 'claim_duplicate')
  }
  const activeCount = mockMyClaims.filter((c) => c.status === 'pending' || c.status === 'approved').length
  if (activeCount >= 3) {
    throw new MockHttpError(409, '每人最多同时认领 3 条，请先完成已有认领', 'claim_limit_reached')
  }
  const body = (ctx.body ?? {}) as { reason?: string }
  if ((body.reason?.trim().length ?? 0) < 10) {
    throw new MockHttpError(422, '请至少用 10 个字说明你的续写计划', 'invalid_reason')
  }
  const claim: MockClaimItem = {
    id: Date.now(),
    entryId: id,
    entryTitle: entry.title,
    claimantName: '演示同学',
    reason: body.reason?.trim() ?? '',
    status: 'pending',
    createdAt: new Date().toISOString(),
  }
  mockMyClaims.unshift(claim)
  return claim
})

// GB/T 7714 与 APA 引用：复用前端引用工具，文案与后端 entry_citation 同口径
mockRoute('GET', '/entries/:id/citation', (ctx) => {
  const id = Number(ctx.params.id)
  const entry = mockEntries.find((e) => e.id === id)
  if (!entry) throw new MockHttpError(404, '条目不存在', 'entry_not_found')
  const style = (ctx.query.get('style') ?? 'gb').toLowerCase() === 'apa' ? 'apa' : 'gb'
  return { style, citation: style === 'apa' ? apaCitation(entry) : gbCitation(entry) }
})

// ---- 学生成果 ----
mockRoute('GET', '/works', (ctx) => {
  const page = Number(ctx.query.get('page') ?? 1)
  const pageSize = Number(ctx.query.get('pageSize') ?? 9)
  const featured = ctx.query.get('featured')
  const workType = ctx.query.get('workType') ?? undefined
  let items = mockWorks.filter((w) => w.status === 'published' || w.status === 'featured')
  if (featured === 'true') items = items.filter((w) => w.featured)
  if (workType) items = items.filter((w) => w.workType === workType)
  return paginate(items, page, pageSize)
})

mockRoute('POST', '/works', (ctx) => {
  requireAuth(ctx)
  const body = (ctx.body ?? {}) as { title?: string; workType?: Work['workType']; summary?: string }
  if (!body.title?.trim() || body.title.trim().length < 2) {
    throw new MockHttpError(422, '作品标题至少 2 个字符', 'invalid_title')
  }
  const id = Math.max(0, ...mockWorks.map((w) => w.id)) + 1
  mockWorks.unshift({
    id,
    title: body.title.trim(),
    workType: body.workType ?? 'image_text',
    authorName: '演示同学',
    school: '济南市历下区实验小学',
    summary: body.summary ?? '',
    likeCount: 0,
    createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
    featured: false,
    status: 'pending',
  })
  return { id, status: 'pending', createdAt: new Date().toISOString() }
})

mockRoute('GET', '/works/stats', () => worksStats)

// 作品详情：仅公开可见的种子作品，浏览数 +1（内存态，刷新重置）。
// 注册在 /works/stats 之后，避免 :id 抢先吞掉 "stats" 字面量。
mockRoute('GET', '/works/:id', (ctx) => {
  const found = mockWorks.find(
    (w) => String(w.id) === ctx.params.id && (w.status === 'published' || w.status === 'featured'),
  )
  if (!found) throw new MockHttpError(404, '作品不存在或未公开', 'work_not_found')
  const detail = found as unknown as {
    content?: string
    sourceCourse?: string
    className?: string
    media?: string[]
    viewCount?: number
  }
  detail.viewCount = (detail.viewCount ?? 0) + 1
  return {
    ...found,
    content: detail.content ?? '',
    sourceCourse: detail.sourceCourse ?? '',
    className: detail.className ?? '',
    media: detail.media?.length ? detail.media : found.cover ? [found.cover] : [],
  }
})

// ---- 平台看板统计（演示口径，阶段 5 切 /stats 真实聚合）----
mockRoute('GET', '/stats/platform', () => platformStats)
// C4：动态流并入已发布公告（置顶优先），公告池为空时与旧静态输出一致
mockRoute('GET', '/news', () => buildMockNews())
mockRoute('GET', '/stats/growth-curve', () => growthCurve)
mockRoute('GET', '/stats/course-source', () => courseSource)
mockRoute('GET', '/stats/relation-network', () => relationNetwork)

// ---- 管理控制台（角色拦截在路由守卫，mock 通道不强制 403；写操作走可变内存池）----
mockRoute('GET', '/console/summary', () => buildConsoleSummary())

// 用户分页检索：role/status/keyword 筛选，与后端 console_users 同口径
mockRoute('GET', '/console/users', (ctx) => {
  const page = Number(ctx.query.get('page') ?? 1)
  const pageSize = Number(ctx.query.get('pageSize') ?? 10)
  const role = ctx.query.get('role') ?? ''
  const status = ctx.query.get('status') ?? ''
  const keyword = ctx.query.get('keyword')?.trim() ?? ''
  let items = [...mockConsoleUsers].sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))
  if (role) items = items.filter((u) => u.role === role)
  if (status === 'active') items = items.filter((u) => u.isActive)
  if (status === 'inactive') items = items.filter((u) => !u.isActive)
  if (keyword) {
    const kw = keyword.toLowerCase()
    items = items.filter(
      (u) => u.username.toLowerCase().includes(kw) || u.displayName.toLowerCase().includes(kw),
    )
  }
  return paginate(items, page, pageSize)
})

// 管理员建账号：错误码与后端一一对齐（重名 409/弱密码与非法角色 422）
mockRoute('POST', '/console/users', (ctx) => {
  const body = (ctx.body ?? {}) as Partial<ConsoleUserCreate>
  const username = (body.username ?? '').trim()
  if (!username) throw new MockHttpError(422, '用户名不能为空', 'username_required')
  if (mockConsoleUsers.some((u) => u.username === username)) {
    throw new MockHttpError(409, '该用户名已被注册', 'username_taken')
  }
  if (!body.role || !MOCK_ROLES.includes(body.role)) {
    throw new MockHttpError(422, '角色仅支持 student/teacher/admin', 'role_not_allowed')
  }
  if (!body.password || body.password.length < 8) {
    throw new MockHttpError(422, '密码强度不足', 'weak_password')
  }
  const created: ConsoleUser = {
    id: Math.max(...mockConsoleUsers.map((u) => u.id)) + 1,
    username,
    displayName: body.displayName?.trim() || username,
    role: body.role,
    school: body.school ?? '',
    className: body.className ?? '',
    avatar: null,
    isActive: true,
    isSynthetic: false,
    createdAt: new Date().toISOString(),
  }
  mockConsoleUsers.push(created)
  appendConsoleAudit('user_create', 'user', created.id, { username, role: created.role })
  return created
})

// 静态子路径先于 :id 注册（与 Ninja 侧同样的路由顺序约束）
mockRoute('GET', '/console/audit-logs', (ctx) => {
  const page = Number(ctx.query.get('page') ?? 1)
  const pageSize = Number(ctx.query.get('pageSize') ?? 10)
  const actorId = ctx.query.get('actorId')
  const action = ctx.query.get('action') ?? ''
  const targetType = ctx.query.get('targetType') ?? ''
  const dateFrom = ctx.query.get('dateFrom')
  const dateTo = ctx.query.get('dateTo')
  let items = [...mockAuditLogs].sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))
  if (actorId) items = items.filter((log) => log.actorId === Number(actorId))
  if (action) items = items.filter((log) => log.action === action)
  if (targetType) items = items.filter((log) => log.targetType === targetType)
  if (dateFrom) items = items.filter((log) => (log.createdAt ?? '') >= dateFrom)
  if (dateTo) items = items.filter((log) => (log.createdAt ?? '') <= dateTo)
  return paginate(items, page, pageSize)
})

// 用户修正：自降权/自停用 409，changes 明细与后端同构
mockRoute('PATCH', '/console/users/:id', (ctx) => {
  const id = Number(ctx.params.id)
  const user = mockConsoleUsers.find((u) => u.id === id)
  if (!user) throw new MockHttpError(404, '用户不存在', 'user_not_found')
  const body = (ctx.body ?? {}) as Partial<ConsoleUserUpdate>
  if (!Object.keys(body).length) throw new MockHttpError(422, '没有需要更新的字段', 'empty_update')

  const changes: Record<string, { from: unknown; to: unknown }> = {}
  if (body.role !== undefined) {
    if (!MOCK_ROLES.includes(body.role)) {
      throw new MockHttpError(422, '角色仅支持 student/teacher/admin', 'role_not_allowed')
    }
    if (user.id === MOCK_ADMIN_ID && body.role !== 'admin') {
      throw new MockHttpError(409, '不能变更自己的管理员角色', 'self_demote_forbidden')
    }
    if (body.role !== user.role) {
      changes.role = { from: user.role, to: body.role }
      user.role = body.role
    }
  }
  if (body.isActive !== undefined) {
    if (user.id === MOCK_ADMIN_ID && body.isActive === false) {
      throw new MockHttpError(409, '不能停用当前登录的自己', 'self_deactivate_forbidden')
    }
    if (body.isActive !== user.isActive) {
      changes.isActive = { from: user.isActive, to: body.isActive }
      user.isActive = body.isActive
    }
  }
  ;(['displayName', 'school', 'className'] as const).forEach((field) => {
    const value = body[field]
    if (value !== undefined) {
      const next = value.trim()
      if (next !== user[field]) {
        changes[field] = { from: user[field], to: next }
        user[field] = next
      }
    }
  })
  if (Object.keys(changes).length) {
    appendConsoleAudit('user_update', 'user', user.id, { changes })
  }
  return user
})

// ---- C3 内容治理·条目（角色拦截在路由守卫；错误码与后端 console/entries.py 一一对齐）----
mockRoute('GET', '/console/entries', (ctx) => {
  const page = Number(ctx.query.get('page') ?? 1)
  const pageSize = Number(ctx.query.get('pageSize') ?? 10)
  const keyword = ctx.query.get('keyword')?.trim() ?? ''
  const categoryKey = ctx.query.get('categoryKey') ?? ''
  const status = ctx.query.get('status') ?? ''
  const includeDeleted = ctx.query.get('includeDeleted') === 'true'
  if (status && !GOVERN_ENTRY_STATUSES.includes(status as EntryStatus)) {
    throw new MockHttpError(422, `未知条目状态：${status}`, 'unknown_status')
  }
  let items = [...mockGovernEntries]
  if (!includeDeleted) items = items.filter((e) => !e.deleted)
  if (status) items = items.filter((e) => e.status === status)
  if (categoryKey) items = items.filter((e) => e.categoryKey === categoryKey)
  if (keyword) {
    const kw = keyword.toLowerCase()
    items = items.filter(
      (e) =>
        e.title.toLowerCase().includes(kw) ||
        e.summary.toLowerCase().includes(kw) ||
        (e.authorName ?? '').toLowerCase().includes(kw),
    )
  }
  items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || b.id - a.id)
  return paginate(items, page, pageSize)
})

mockRoute('PATCH', '/console/entries/:id', (ctx) => {
  const entry = findGovernEntry(Number(ctx.params.id))
  if (!entry) throw new MockHttpError(404, '条目不存在', 'entry_not_found')
  if (entry.deleted) throw new MockHttpError(409, '条目已删除，请先恢复后再编辑', 'entry_deleted')
  const body = (ctx.body ?? {}) as ConsoleEntryUpdate
  if (!Object.keys(body).length) throw new MockHttpError(422, '没有需要更新的字段', 'empty_update')

  const changes: Record<string, { from: unknown; to: unknown }> = {}
  ;(['title', 'summary', 'content'] as const).forEach((field) => {
    const raw = body[field]
    if (raw !== undefined) {
      const next = raw.trim()
      if (!next) throw new MockHttpError(422, `${field} 不能为空`, 'field_required')
      if (next !== entry[field]) {
        changes[field] = { from: entry[field], to: next }
        entry[field] = next
      }
    }
  })
  if (body.categoryKey !== undefined) {
    const category = mockGovernCategories.find((c) => c.key === body.categoryKey)
    if (!category) throw new MockHttpError(422, `未知分类：${body.categoryKey}`, 'unknown_category')
    if (category.key !== entry.categoryKey) {
      changes.categoryKey = { from: entry.categoryKey, to: category.key }
      entry.categoryKey = category.key
      entry.categoryLabel = category.label
    }
  }
  if (body.tags !== undefined) {
    // 全量替换：去重保序、限 10 枚；新标签自动入池，与后端 Tag.get_or_create 同构
    const names = [...new Set(body.tags.map((t) => t.trim()).filter(Boolean))].slice(0, MAX_TAGS_PER_ENTRY)
    const oldNames = [...entry.tags]
    if (names.join("|") !== oldNames.join("|")) {
      names.forEach((name) => {
        if (!mockGovernTags.some((t) => t.name === name)) createGovernTag(name)
      })
      changes.tags = { from: oldNames, to: names }
      entry.tags = names
    }
  }
  // mediaIds 为追加挂载：mock 无媒体库，未知 id/超量/归属校验由真实通道承接
  if (Object.keys(changes).length) {
    entry.updatedAt = new Date().toISOString()
    appendConsoleAudit('entry_update', 'entry', entry.id, { changes })
  }
  return entry
})

mockRoute('POST', '/console/entries/:id/soft-delete', (ctx) => {
  const entry = findGovernEntry(Number(ctx.params.id))
  if (!entry) throw new MockHttpError(404, '条目不存在', 'entry_not_found')
  if (entry.deleted) throw new MockHttpError(409, '条目已处于删除状态', 'entry_already_deleted')
  entry.deleted = true
  entry.updatedAt = new Date().toISOString()
  appendConsoleAudit('entry_soft_delete', 'entry', entry.id, { title: entry.title })
  return entry
})

mockRoute('POST', '/console/entries/:id/restore', (ctx) => {
  const entry = findGovernEntry(Number(ctx.params.id))
  if (!entry) throw new MockHttpError(404, '条目不存在', 'entry_not_found')
  if (!entry.deleted) throw new MockHttpError(409, '条目未删除，无需恢复', 'entry_not_deleted')
  entry.deleted = false
  entry.updatedAt = new Date().toISOString()
  appendConsoleAudit('entry_restore', 'entry', entry.id, { title: entry.title })
  return entry
})

mockRoute('POST', '/console/entries/:id/reviews', (ctx) => {
  const entry = findGovernEntry(Number(ctx.params.id))
  if (!entry) throw new MockHttpError(404, '条目不存在', 'entry_not_found')
  const body = (ctx.body ?? {}) as CurationReviewInput
  const content = (body.content ?? '').trim()
  if (!content) throw new MockHttpError(422, '评语内容不能为空', 'review_content_required')
  if (body.rating !== undefined && body.rating !== null && (body.rating < 1 || body.rating > 5)) {
    throw new MockHttpError(422, '评分仅支持 1-5 分', 'review_rating_invalid')
  }
  const existed = mockGovernReviews.some((r) => r.entryId === entry.id)
  const review = upsertGovernReview(entry.id, {
    content,
    rating: body.rating ?? null,
    isPublished: body.isPublished ?? true,
  })
  appendConsoleAudit('curation_review_write', 'review', review.id, {
    entryId: entry.id,
    created: !existed,
    isPublished: review.isPublished,
  })
  return review
})

// ---- C3 内容治理·人工关系边（related/similar 规则边只读、禁删）----
mockRoute('GET', '/console/relations', (ctx) => {
  const entryId = ctx.query.get('entryId')
  let items = [...mockGovernRelations]
  if (entryId) items = items.filter((r) => r.fromEntryId === Number(entryId))
  items.sort((a, b) => b.id - a.id)
  return items.map(toRelationOut)
})

mockRoute('POST', '/console/relations', (ctx) => {
  const body = (ctx.body ?? {}) as RelationCreate
  if (!MANUAL_RELATION_TYPES.includes(body.relationType)) {
    throw new MockHttpError(
      422,
      '控制台仅可编目 continuation/origin 人工边，related/similar 由规则种子维护',
      'relation_type_not_allowed',
    )
  }
  const source = findGovernEntry(body.fromEntryId)
  if (!source || source.deleted) {
    throw new MockHttpError(422, `起点条目不存在：${body.fromEntryId}`, 'from_entry_not_found')
  }
  const target = findGovernEntry(body.toEntryId)
  if (!target || target.deleted) {
    throw new MockHttpError(422, `终点条目不存在：${body.toEntryId}`, 'to_entry_not_found')
  }
  if (source.id === target.id) {
    throw new MockHttpError(422, '关系边的起点与终点不能是同一条目', 'relation_self_loop')
  }
  if (
    mockGovernRelations.some(
      (r) =>
        r.fromEntryId === source.id &&
        r.toEntryId === target.id &&
        r.relationType === body.relationType,
    )
  ) {
    throw new MockHttpError(409, '同类型关系边已存在', 'relation_exists')
  }
  const rel = addGovernRelation({ ...body, weight: body.weight ?? 1 })
  appendConsoleAudit('relation_create', 'entry', source.id, {
    relationId: rel.id,
    toEntryId: target.id,
    relationType: rel.relationType,
  })
  return rel
})

mockRoute('DELETE', '/console/relations/:id', (ctx) => {
  const id = Number(ctx.params.id)
  const index = mockGovernRelations.findIndex((r) => r.id === id)
  if (index < 0) throw new MockHttpError(404, '关系边不存在', 'relation_not_found')
  const rel = mockGovernRelations[index]
  if (SEED_OWNED_RELATION_TYPES.includes(rel.relationType)) {
    throw new MockHttpError(409, '规则生成的关系边归种子任务所有，控制台不可删除', 'relation_seed_owned')
  }
  mockGovernRelations.splice(index, 1)
  appendConsoleAudit('relation_delete', 'entry', rel.fromEntryId, {
    fromEntryId: rel.fromEntryId,
    toEntryId: rel.toEntryId,
    relationType: rel.relationType,
  })
  return { message: '关系边已删除', code: 'ok' }
})

// ---- C3 内容治理·分类词表（分类/标签/专题）----
mockRoute('GET', '/console/categories', () => mockGovernCategories.map(toCategoryOut))

mockRoute('POST', '/console/categories', (ctx) => {
  const body = (ctx.body ?? {}) as CategoryCreate
  const key = (body.key ?? '').trim()
  const label = (body.label ?? '').trim()
  if (!key) throw new MockHttpError(422, '分类键不能为空', 'category_key_required')
  if (!label) throw new MockHttpError(422, '分类名不能为空', 'category_label_required')
  if (mockGovernCategories.some((c) => c.key === key)) {
    throw new MockHttpError(409, `分类键已存在：${key}`, 'category_key_exists')
  }
  if (mockGovernCategories.some((c) => c.label === label)) {
    throw new MockHttpError(409, `分类名已存在：${label}`, 'category_label_exists')
  }
  let parentKey: string | null = null
  if (body.parentKey) {
    const parent = mockGovernCategories.find((c) => c.key === body.parentKey)
    if (!parent) throw new MockHttpError(422, `父分类不存在：${body.parentKey}`, 'unknown_parent_category')
    parentKey = parent.key
  }
  const category: ConsoleCategory = {
    key,
    label,
    subtitle: (body.subtitle ?? '').trim(),
    coverImageId: null,
    coverUrl: null,
    parentKey,
    sortOrder: body.sortOrder ?? 0,
    isActive: true,
    entryCount: 0,
  }
  mockGovernCategories.push(category)
  appendConsoleAudit('category_create', 'category', category.key, { label })
  return toCategoryOut(category)
})

mockRoute('PATCH', '/console/categories/:key', (ctx) => {
  const category = mockGovernCategories.find((c) => c.key === ctx.params.key)
  if (!category) throw new MockHttpError(404, '分类不存在', 'category_not_found')
  const body = (ctx.body ?? {}) as CategoryUpdate
  if (!Object.keys(body).length) throw new MockHttpError(422, '没有需要更新的字段', 'empty_update')

  const changes: Record<string, { from: unknown; to: unknown }> = {}
  if (body.label !== undefined) {
    const label = body.label.trim()
    if (!label) throw new MockHttpError(422, '分类名不能为空', 'category_label_required')
    if (mockGovernCategories.some((c) => c.key !== category.key && c.label === label)) {
      throw new MockHttpError(409, `分类名已存在：${label}`, 'category_label_exists')
    }
    if (label !== category.label) {
      changes.label = { from: category.label, to: label }
      category.label = label
    }
  }
  if (body.subtitle !== undefined) {
    const subtitle = body.subtitle.trim()
    if (subtitle !== category.subtitle) {
      changes.subtitle = { from: category.subtitle, to: subtitle }
      category.subtitle = subtitle
    }
  }
  // 封面图：显式传 null 清空并回落内置分类图；非空 id 须命中媒体登记表
  if ('coverImageId' in body) {
    const nextId = body.coverImageId ?? null
    let nextUrl: string | null = null
    if (nextId !== null) {
      const url = resolveMockMediaUrl(nextId)
      if (url === undefined) {
        throw new MockHttpError(422, `图片媒体不存在：${nextId}`, 'media_not_found')
      }
      nextUrl = url
    }
    if (nextId !== category.coverImageId) {
      changes.coverImageId = { from: category.coverImageId, to: nextId }
      category.coverImageId = nextId
      category.coverUrl = nextUrl
    }
  }
  if (body.sortOrder !== undefined && body.sortOrder !== category.sortOrder) {
    changes.sortOrder = { from: category.sortOrder, to: body.sortOrder }
    category.sortOrder = body.sortOrder
  }
  if (body.isActive !== undefined && body.isActive !== category.isActive) {
    changes.isActive = { from: category.isActive, to: body.isActive }
    category.isActive = body.isActive
  }
  if ('parentKey' in body) {
    const parentKey = body.parentKey ?? null
    if (parentKey === category.key) {
      throw new MockHttpError(422, '分类不能挂到自己名下', 'category_parent_self')
    }
    if (parentKey && !mockGovernCategories.some((c) => c.key === parentKey)) {
      throw new MockHttpError(422, `父分类不存在：${parentKey}`, 'unknown_parent_category')
    }
    if (parentKey !== category.parentKey) {
      changes.parentKey = { from: category.parentKey, to: parentKey }
      category.parentKey = parentKey
    }
  }
  if (Object.keys(changes).length) {
    appendConsoleAudit('category_update', 'category', category.key, { changes })
  }
  return toCategoryOut(category)
})

mockRoute('GET', '/console/tags', () =>
  mockGovernTags.map((t) => ({ ...t, usageCount: tagUsageCount(t.name) })),
)

mockRoute('POST', '/console/tags', (ctx) => {
  const body = (ctx.body ?? {}) as TagCreate
  const name = (body.name ?? '').trim()
  if (!name) throw new MockHttpError(422, '标签名不能为空', 'tag_name_required')
  if (mockGovernTags.some((t) => t.name === name)) {
    throw new MockHttpError(409, `标签已存在：${name}`, 'tag_exists')
  }
  const tag = createGovernTag(name)
  appendConsoleAudit('tag_create', 'tag', tag.id, { name })
  return { ...tag, usageCount: 0 }
})

mockRoute('PATCH', '/console/tags/:id', (ctx) => {
  const tag = mockGovernTags.find((t) => t.id === Number(ctx.params.id))
  if (!tag) throw new MockHttpError(404, '标签不存在', 'tag_not_found')
  const body = (ctx.body ?? {}) as TagUpdate
  const name = (body.name ?? '').trim()
  if (!name) throw new MockHttpError(422, '标签名不能为空', 'tag_name_required')
  if (mockGovernTags.some((t) => t.id !== tag.id && t.name === name)) {
    throw new MockHttpError(409, `标签已存在：${name}`, 'tag_exists')
  }
  if (name !== tag.name) {
    const oldName = tag.name
    renameGovernTag(tag, name)
    appendConsoleAudit('tag_update', 'tag', tag.id, {
      changes: { name: { from: oldName, to: name } },
    })
  }
  return { ...tag, usageCount: tagUsageCount(tag.name) }
})

mockRoute('GET', '/console/topics', () => mockGovernTopics.map(toTopicOut))

mockRoute('POST', '/console/topics', (ctx) => {
  const body = (ctx.body ?? {}) as TopicCreate
  const key = (body.key ?? '').trim()
  const label = (body.label ?? '').trim()
  if (!key) throw new MockHttpError(422, '专题键不能为空', 'topic_key_required')
  if (!label) throw new MockHttpError(422, '专题名不能为空', 'topic_label_required')
  if (mockGovernTopics.some((t) => t.key === key)) {
    throw new MockHttpError(409, `专题键已存在：${key}`, 'topic_key_exists')
  }
  const topic = { key, label, sortOrder: body.sortOrder ?? 0, isActive: true, entryCount: 0 }
  mockGovernTopics.push(topic)
  appendConsoleAudit('topic_create', 'topic', topic.key, { label })
  return toTopicOut(topic)
})

mockRoute('PATCH', '/console/topics/:key', (ctx) => {
  const topic = mockGovernTopics.find((t) => t.key === ctx.params.key)
  if (!topic) throw new MockHttpError(404, '专题不存在', 'topic_not_found')
  const body = (ctx.body ?? {}) as TopicUpdate
  if (!Object.keys(body).length) throw new MockHttpError(422, '没有需要更新的字段', 'empty_update')

  const changes: Record<string, { from: unknown; to: unknown }> = {}
  if (body.label !== undefined) {
    const label = body.label.trim()
    if (!label) throw new MockHttpError(422, '专题名不能为空', 'topic_label_required')
    if (label !== topic.label) {
      changes.label = { from: topic.label, to: label }
      topic.label = label
    }
  }
  if (body.sortOrder !== undefined && body.sortOrder !== topic.sortOrder) {
    changes.sortOrder = { from: topic.sortOrder, to: body.sortOrder }
    topic.sortOrder = body.sortOrder
  }
  if (body.isActive !== undefined && body.isActive !== topic.isActive) {
    changes.isActive = { from: topic.isActive, to: body.isActive }
    topic.isActive = body.isActive
  }
  if (Object.keys(changes).length) {
    appendConsoleAudit('topic_update', 'topic', topic.key, { changes })
  }
  return toTopicOut(topic)
})

// ---- C3 内容治理·数字展览与展项编排 ----
mockRoute('GET', '/console/exhibitions', (ctx) => {
  const includeDeleted = ctx.query.get('includeDeleted') === 'true'
  return mockGovernExhibitions
    .filter((x) => includeDeleted || !x.deleted)
    .sort((a, b) => b.id - a.id)
    .map(toExhibitionOut)
})

mockRoute('POST', '/console/exhibitions', (ctx) => {
  const body = (ctx.body ?? {}) as ExhibitionCreate
  const title = (body.title ?? '').trim()
  if (!title) throw new MockHttpError(422, '展览标题不能为空', 'exhibition_title_required')
  const status = body.status ?? 'draft'
  if (!EXHIBITION_STATUSES.includes(status)) {
    throw new MockHttpError(422, '展览状态仅支持 draft/published/archived', 'exhibition_status_invalid')
  }
  const startedAt = body.startedAt ?? null
  const endedAt = body.endedAt ?? null
  if (startedAt && endedAt && endedAt < startedAt) {
    throw new MockHttpError(422, '撤展日期不能早于开展日期', 'exhibition_date_invalid')
  }
  let curatorId: number | null = null
  let curatorName: string | null = null
  if (body.curatorId) {
    const curator = mockConsoleUsers.find(
      (u) => u.id === body.curatorId && (u.role === 'teacher' || u.role === 'admin'),
    )
    if (!curator) throw new MockHttpError(422, '策展人不存在或不是教师/管理员角色', 'curator_invalid')
    curatorId = curator.id
    curatorName = curator.displayName
  }
  const exhibition: ConsoleExhibition = {
    id: nextExhibitionId(),
    title,
    description: (body.description ?? '').trim(),
    cover: null, // mock 无媒体库，封面校验由真实通道承接
    curatorId,
    curatorName,
    status,
    startedAt,
    endedAt,
    itemCount: 0,
    deleted: false,
    createdAt: new Date().toISOString(),
  }
  mockGovernExhibitions.unshift(exhibition)
  appendConsoleAudit('exhibition_create', 'exhibition', exhibition.id, { title, status })
  return toExhibitionOut(exhibition)
})

mockRoute('PATCH', '/console/exhibitions/:id', (ctx) => {
  const exhibition = mockGovernExhibitions.find((x) => x.id === Number(ctx.params.id))
  if (!exhibition) throw new MockHttpError(404, '展览不存在', 'exhibition_not_found')
  const body = (ctx.body ?? {}) as ExhibitionUpdate
  if (!Object.keys(body).length) throw new MockHttpError(422, '没有需要更新的字段', 'empty_update')

  const changes: Record<string, { from: unknown; to: unknown }> = {}
  if (body.title !== undefined) {
    const title = body.title.trim()
    if (!title) throw new MockHttpError(422, '展览标题不能为空', 'exhibition_title_required')
    if (title !== exhibition.title) {
      changes.title = { from: exhibition.title, to: title }
      exhibition.title = title
    }
  }
  if (body.description !== undefined) {
    const description = body.description.trim()
    if (description !== exhibition.description) {
      changes.description = { from: exhibition.description, to: description }
      exhibition.description = description
    }
  }
  if (body.status !== undefined) {
    if (!EXHIBITION_STATUSES.includes(body.status)) {
      throw new MockHttpError(422, '展览状态仅支持 draft/published/archived', 'exhibition_status_invalid')
    }
    if (body.status !== exhibition.status) {
      changes.status = { from: exhibition.status, to: body.status }
      exhibition.status = body.status
    }
  }
  if ('curatorId' in body) {
    let curatorId: number | null = null
    let curatorName: string | null = null
    if (body.curatorId) {
      const curator = mockConsoleUsers.find(
        (u) => u.id === body.curatorId && (u.role === 'teacher' || u.role === 'admin'),
      )
      if (!curator) throw new MockHttpError(422, '策展人不存在或不是教师/管理员角色', 'curator_invalid')
      curatorId = curator.id
      curatorName = curator.displayName
    }
    if (curatorId !== exhibition.curatorId) {
      changes.curatorId = { from: exhibition.curatorId, to: curatorId }
      exhibition.curatorId = curatorId
      exhibition.curatorName = curatorName
    }
  }
  if (body.startedAt !== undefined && body.startedAt !== exhibition.startedAt) {
    changes.startedAt = { from: exhibition.startedAt, to: body.startedAt ?? null }
    exhibition.startedAt = body.startedAt ?? null
  }
  if (body.endedAt !== undefined && body.endedAt !== exhibition.endedAt) {
    changes.endedAt = { from: exhibition.endedAt, to: body.endedAt ?? null }
    exhibition.endedAt = body.endedAt ?? null
  }
  if (
    exhibition.startedAt &&
    exhibition.endedAt &&
    exhibition.endedAt < exhibition.startedAt
  ) {
    throw new MockHttpError(422, '撤展日期不能早于开展日期', 'exhibition_date_invalid')
  }
  if (Object.keys(changes).length) {
    appendConsoleAudit('exhibition_update', 'exhibition', exhibition.id, { changes })
  }
  return toExhibitionOut(exhibition)
})

mockRoute('GET', '/console/exhibitions/:id/items', (ctx) => {
  const exhibition = mockGovernExhibitions.find((x) => x.id === Number(ctx.params.id))
  if (!exhibition) throw new MockHttpError(404, '展览不存在', 'exhibition_not_found')
  return itemsOfExhibition(exhibition.id)
})

mockRoute('POST', '/console/exhibitions/:id/items', (ctx) => {
  const exhibition = mockGovernExhibitions.find((x) => x.id === Number(ctx.params.id))
  if (!exhibition) throw new MockHttpError(404, '展览不存在', 'exhibition_not_found')
  const body = (ctx.body ?? {}) as ExhibitionItemCreate
  const work = mockWorks.find((w) => w.id === body.workId)
  if (!work) throw new MockHttpError(422, `作品不存在或已删除：${body.workId}`, 'work_not_found')
  if (mockGovernExhibitionItems.some((i) => i.exhibitionId === exhibition.id && i.workId === work.id)) {
    throw new MockHttpError(409, '该作品已在本展览中', 'exhibition_item_exists')
  }
  const sortOrder =
    body.sortOrder ?? itemsOfExhibition(exhibition.id).reduce((max, i) => Math.max(max, i.sortOrder), -1) + 1
  const item = buildExhibitionItem(exhibition.id, work.id, sortOrder, (body.note ?? '').trim())
  mockGovernExhibitionItems.push(item)
  appendConsoleAudit('exhibition_item_create', 'exhibition', exhibition.id, {
    itemId: item.id,
    workId: work.id,
    sortOrder,
  })
  return item
})

mockRoute('PATCH', '/console/exhibitions/:id/items/:itemId', (ctx) => {
  const exhibitionId = Number(ctx.params.id)
  const item = mockGovernExhibitionItems.find(
    (i) => i.id === Number(ctx.params.itemId) && i.exhibitionId === exhibitionId,
  )
  if (!item) throw new MockHttpError(404, '展项不存在', 'exhibition_item_not_found')
  const body = (ctx.body ?? {}) as ExhibitionItemUpdate
  if (!Object.keys(body).length) throw new MockHttpError(422, '没有需要更新的字段', 'empty_update')

  const changes: Record<string, { from: unknown; to: unknown }> = {}
  if (body.sortOrder !== undefined && body.sortOrder !== item.sortOrder) {
    changes.sortOrder = { from: item.sortOrder, to: body.sortOrder }
    item.sortOrder = body.sortOrder
  }
  if (body.note !== undefined) {
    const note = body.note.trim()
    if (note !== item.note) {
      changes.note = { from: item.note, to: note }
      item.note = note
    }
  }
  if (Object.keys(changes).length) {
    appendConsoleAudit('exhibition_item_update', 'exhibition', exhibitionId, {
      itemId: item.id,
      changes,
    })
  }
  return item
})

mockRoute('DELETE', '/console/exhibitions/:id/items/:itemId', (ctx) => {
  const exhibitionId = Number(ctx.params.id)
  const index = mockGovernExhibitionItems.findIndex(
    (i) => i.id === Number(ctx.params.itemId) && i.exhibitionId === exhibitionId,
  )
  if (index < 0) throw new MockHttpError(404, '展项不存在', 'exhibition_item_not_found')
  const [item] = mockGovernExhibitionItems.splice(index, 1)
  appendConsoleAudit('exhibition_item_delete', 'exhibition', exhibitionId, {
    itemId: item.id,
    workId: item.workId,
  })
  return { message: '展项已移出', code: 'ok' }
})

// ---- C4 站点运营（角色拦截在路由守卫；错误码与后端 apps/console/siteops.py 一一对齐）----
const ANNOUNCEMENT_STATUSES = ['draft', 'published']

// ---------- 公告 ----------
mockRoute('GET', '/console/announcements', (ctx) => {
  const page = Number(ctx.query.get('page') ?? 1)
  const pageSize = Number(ctx.query.get('pageSize') ?? 10)
  const status = ctx.query.get('status') ?? ''
  const keyword = ctx.query.get('keyword')?.trim() ?? ''
  let items = [...mockAnnouncements].sort(
    (a, b) =>
      Number(b.isPinned) - Number(a.isPinned) ||
      (b.createdAt ?? '').localeCompare(a.createdAt ?? '') ||
      b.id - a.id,
  )
  if (status) items = items.filter((a) => a.status === status)
  if (keyword) {
    const kw = keyword.toLowerCase()
    items = items.filter(
      (a) => a.title.toLowerCase().includes(kw) || a.content.toLowerCase().includes(kw),
    )
  }
  return paginate(items, page, pageSize)
})

mockRoute('POST', '/console/announcements', (ctx) => {
  const body = (ctx.body ?? {}) as AnnouncementCreate
  const title = (body.title ?? '').trim()
  const content = (body.content ?? '').trim()
  if (!title) throw new MockHttpError(422, '公告标题不能为空', 'announcement_title_required')
  if (!content) throw new MockHttpError(422, '公告正文不能为空', 'announcement_content_required')
  const status = body.status ?? 'draft'
  if (!ANNOUNCEMENT_STATUSES.includes(status)) {
    throw new MockHttpError(422, '公告状态仅支持 draft/published', 'announcement_status_invalid')
  }
  if (body.publishAt && body.expireAt && body.expireAt < body.publishAt) {
    throw new MockHttpError(422, '过期时间不能早于生效时间', 'announcement_date_invalid')
  }
  const now = isoNow()
  const row: Announcement = {
    id: nextAnnouncementId(),
    title,
    content,
    status,
    isPinned: body.isPinned ?? false,
    publishAt: body.publishAt ?? null,
    expireAt: body.expireAt ?? null,
    authorId: MOCK_ADMIN_ID,
    authorName: '平台管理员',
    createdAt: now,
    updatedAt: now,
  }
  mockAnnouncements.push(row)
  appendConsoleAudit('announcement_create', 'announcement', row.id, {
    title,
    status: row.status,
  })
  return row
})

mockRoute('PATCH', '/console/announcements/:id', (ctx) => {
  const row = findMockAnnouncement(Number(ctx.params.id))
  if (!row) throw new MockHttpError(404, '公告不存在', 'announcement_not_found')
  const body = (ctx.body ?? {}) as AnnouncementUpdate
  if (!Object.keys(body).length) {
    throw new MockHttpError(422, '没有需要更新的字段', 'empty_update')
  }

  const changes: Record<string, { from: unknown; to: unknown }> = {}
  if (body.title !== undefined) {
    const title = body.title.trim()
    if (!title) throw new MockHttpError(422, '公告标题不能为空', 'announcement_title_required')
    if (title !== row.title) changes.title = { from: row.title, to: title }
    row.title = title
  }
  if (body.content !== undefined) {
    const content = body.content.trim()
    if (!content) throw new MockHttpError(422, '公告正文不能为空', 'announcement_content_required')
    if (content !== row.content) changes.content = { from: row.content, to: content }
    row.content = content
  }
  if (body.status !== undefined) {
    if (!ANNOUNCEMENT_STATUSES.includes(body.status)) {
      throw new MockHttpError(422, '公告状态仅支持 draft/published', 'announcement_status_invalid')
    }
    if (body.status !== row.status) changes.status = { from: row.status, to: body.status }
    row.status = body.status
  }
  if (body.isPinned !== undefined && body.isPinned !== row.isPinned) {
    changes.isPinned = { from: row.isPinned, to: body.isPinned }
    row.isPinned = body.isPinned
  }
  ;(['publishAt', 'expireAt'] as const).forEach((field) => {
    if (body[field] !== undefined && body[field] !== row[field]) {
      changes[field] = { from: row[field], to: body[field] }
      row[field] = body[field]
    }
  })
  if (row.publishAt && row.expireAt && row.expireAt < row.publishAt) {
    throw new MockHttpError(422, '过期时间不能早于生效时间', 'announcement_date_invalid')
  }
  if (Object.keys(changes).length) {
    row.updatedAt = isoNow()
    appendConsoleAudit('announcement_update', 'announcement', row.id, { changes })
  }
  return row
})

// 静态子路径先于 :id 注册（与 Ninja 侧同样的路由顺序约束）
mockRoute('POST', '/console/announcements/:id/publish', (ctx) => {
  const row = findMockAnnouncement(Number(ctx.params.id))
  if (!row) throw new MockHttpError(404, '公告不存在', 'announcement_not_found')
  if (row.status !== 'published') {
    row.status = 'published'
    row.updatedAt = isoNow()
    appendConsoleAudit('announcement_publish', 'announcement', row.id, { title: row.title })
  }
  return row
})

mockRoute('POST', '/console/announcements/:id/unpublish', (ctx) => {
  const row = findMockAnnouncement(Number(ctx.params.id))
  if (!row) throw new MockHttpError(404, '公告不存在', 'announcement_not_found')
  if (row.status !== 'draft') {
    row.status = 'draft'
    row.updatedAt = isoNow()
    appendConsoleAudit('announcement_unpublish', 'announcement', row.id, { title: row.title })
  }
  return row
})

mockRoute('DELETE', '/console/announcements/:id', (ctx) => {
  const idx = mockAnnouncements.findIndex((a) => a.id === Number(ctx.params.id))
  if (idx === -1) throw new MockHttpError(404, '公告不存在', 'announcement_not_found')
  const [removed] = mockAnnouncements.splice(idx, 1)
  appendConsoleAudit('announcement_delete', 'announcement', removed.id, { title: removed.title })
  return { message: '公告已删除', code: 'ok' }
})

// 公开消费：mock 通道无登录态，preview 直接返回预览全集，403 由真实后端守卫
mockRoute('GET', '/announcements', (ctx) => {
  const preview = ctx.query.get('preview') === '1'
  return publicMockAnnouncements(preview).map(toPublicAnnouncement)
})

// ---------- AI 运营内容 ----------
mockRoute('GET', '/console/ai-content/:key', (ctx) => {
  const row = findMockAiContent(ctx.params.key)
  if (!row) throw new MockHttpError(404, 'AI 内容 key 不存在', 'ai_content_key_not_found')
  return { key: row.key, payload: row.payload, updatedByName: row.updatedByName, updatedAt: row.updatedAt }
})

mockRoute('PUT', '/console/ai-content/:key', (ctx) => {
  const key = ctx.params.key
  if (!AI_CONTENT_KEYS.includes(key as (typeof AI_CONTENT_KEYS)[number])) {
    throw new MockHttpError(404, 'AI 内容 key 不存在', 'ai_content_key_not_found')
  }
  const body = (ctx.body ?? {}) as { payload?: unknown }
  const invalid = validateAiPayload(key, body.payload)
  if (invalid) throw new MockHttpError(422, invalid, 'ai_payload_invalid')
  const payload = body.payload as unknown[]
  const row = mockAiContent.find((item) => item.key === key)!
  row.payload = payload
  row.updatedByName = '平台管理员'
  row.updatedAt = isoNow()
  appendConsoleAudit('ai_content_update', 'ai_content', key, { groups: payload.length })
  return { key: row.key, payload: row.payload, updatedByName: row.updatedByName, updatedAt: row.updatedAt }
})

// ---- C5 站点装修（角色拦截在路由守卫；mock 无登录态，preview 直接放行，403 由真实后端承接）----
// 公开读：匿名拿 published；mock 通道不模拟预览鉴权四态
mockRoute('GET', '/site/layout', (ctx) =>
  getPublicMockLayout(ctx.query.get('preview') === '1'),
)

mockRoute('GET', '/console/site-layout', () => getMockConsoleLayout())

mockRoute('PUT', '/console/site-layout/draft', (ctx) => {
  const body = (ctx.body ?? {}) as { tree?: unknown }
  const invalid = validateMockLayoutTree(body.tree)
  if (invalid) throw new MockHttpError(422, invalid, 'layout_validation_failed')
  return saveMockDraft(body.tree as SiteLayoutTree)
})

mockRoute('POST', '/console/site-layout/publish', (ctx) => {
  const body = (ctx.body ?? {}) as { expectedVersion?: number }
  if (body.expectedVersion !== mockSiteLayout.version) {
    throw new MockHttpError(409, '装修树版本已过期，请重载后再发布', 'layout_version_conflict')
  }
  return publishMockLayout()
})

mockRoute('POST', '/console/site-layout/draft/reset', () => resetMockDraft())

// ---- 认证（mock：不校验密码，发演示 token；用户名映射角色，支撑 /console 演示）----
function resolveMockRole(username: string): UserRole {
  if (username === 'demo_admin') return 'admin'
  if (username.startsWith('demo_teacher')) return 'teacher'
  return 'student'
}

function buildMockUser(username: string): User {
  const role = resolveMockRole(username)
  if (role === 'admin') {
    return { id: MOCK_ADMIN_ID, username, displayName: '平台管理员', role, school: '齐鲁文化职业学院' }
  }
  if (role === 'teacher') {
    const displayName = username === 'demo_teacher_2' ? '沈知微' : '王明远'
    return { id: 9002, username, displayName, role, school: '齐鲁文化职业学院' }
  }
  return {
    id: 1,
    username,
    displayName: '演示同学',
    role,
    school: '济南市历下区实验小学',
    className: '六年级（1）班',
  }
}

// 内存会话：登录后 /users/me 回同一身份，刷新模拟（重新拉 me）不再掉回学生
let mockSession: User = buildMockUser('demo_student')

mockRoute('POST', '/auth/login', (ctx) => {
  const body = (ctx.body ?? {}) as { username?: string }
  const username = body.username ?? 'demo_student'
  mockSession = buildMockUser(username)
  return { token: `mock-token-${username}`, user: mockSession }
})

mockRoute('POST', '/auth/register', (ctx) => {
  const body = (ctx.body ?? {}) as {
    username?: string
    school?: string
    college?: string
    className?: string
  }
  const username = body.username ?? 'new_user'
  mockSession = {
    id: 2,
    username,
    displayName: '新同学',
    role: 'student',
    school: body.school ?? '',
    college: body.college ?? '',
    className: body.className ?? '',
  }
  return { token: `mock-token-${username}`, user: mockSession }
})

mockRoute('GET', '/users/me', () => mockSession)

// ---- AI 助手：关键词匹配 mock 引擎 + 内存会话池（与后端 ai 端点同构）----
// C4：DB 优先读法的 mock 等价——读 AI 运营内容池，池行缺失才回落静态常量
mockRoute('GET', '/ai/suggestions', () => getMockAiPayload('suggested_questions'))
mockRoute('GET', '/ai/capabilities', () => getMockAiPayload('capabilities'))

mockRoute('POST', '/ai/conversations', (ctx) => {
  const body = (ctx.body ?? {}) as { title?: string }
  return createMockConversation(body.title?.trim() ?? '')
})

mockRoute('GET', '/ai/conversations', () => mockAiConversations.map(toConversationOut))

// 静态子路径先于 :id 注册（与 Ninja 侧同样的路由顺序约束）
mockRoute('POST', '/ai/conversations/messages', (ctx) => {
  const body = (ctx.body ?? {}) as { content?: string; conversationId?: number | null }
  if (
    body.conversationId &&
    !mockAiConversations.some((c) => c.id === body.conversationId)
  ) {
    throw new MockHttpError(404, '会话不存在', 'ai_conversation_not_found')
  }
  return mockAsk(body.content ?? '', body.conversationId)
})

mockRoute('GET', '/ai/conversations/:id', (ctx) => {
  const conv = mockAiConversations.find((c) => c.id === Number(ctx.params.id))
  if (!conv) throw new MockHttpError(404, '会话不存在', 'ai_conversation_not_found')
  return conv
})

mockRoute('DELETE', '/ai/conversations/:id', (ctx) => {
  const id = Number(ctx.params.id)
  if (!removeMockConversation(id)) {
    throw new MockHttpError(404, '会话不存在', 'ai_conversation_not_found')
  }
  return { id, deleted: true }
})

mockRoute('PATCH', '/ai/messages/:id/feedback', (ctx) => {
  const id = Number(ctx.params.id)
  const body = (ctx.body ?? {}) as { feedback?: string }
  if (!['', 'up', 'down'].includes(body.feedback ?? '')) {
    throw new MockHttpError(422, '反馈仅支持 up/down/空', 'invalid_feedback')
  }
  for (const conv of mockAiConversations) {
    const msg = conv.messages.find((m) => m.id === id && m.role === 'assistant')
    if (msg) {
      msg.feedback = (body.feedback ?? '') as '' | 'up' | 'down'
      return msg
    }
  }
  throw new MockHttpError(404, '消息不存在', 'message_not_found')
})

// ---- 个人中心与通知（阶段 6：与 Ninja /users/me/*、/notifications* 同构）----
function pageFromQuery<T>(items: T[], ctx: MockContext): PageResult<T> {
  const page = Number(ctx.query.get('page') ?? 1)
  const pageSize = Number(ctx.query.get('pageSize') ?? 9)
  return paginate(items, page, pageSize)
}

mockRoute('GET', '/users/me/favorites', (ctx) => pageFromQuery(mockFavoriteEntries, ctx))
mockRoute('GET', '/users/me/submissions', (ctx) => pageFromQuery(mockMySubmissions, ctx))
mockRoute('GET', '/users/me/works', (ctx) => pageFromQuery(mockMyWorks, ctx))
mockRoute('GET', '/users/me/comments', () => mockMyComments)

mockRoute('GET', '/users/me/stats', () => ({
  favorites: mockFavoriteEntries.length,
  submissions: mockMySubmissions.length,
  works: mockMyWorks.length,
  comments: mockMyComments.length,
  claims: 1,
  unreadNotifications: mockNotifications.filter((n) => !n.isRead).length,
}))

mockRoute('GET', '/notifications', (ctx) => pageFromQuery(mockNotifications, ctx))

mockRoute('POST', '/notifications/:id/read', (ctx) => {
  const note = mockNotifications.find((n) => n.id === Number(ctx.params.id))
  if (!note) throw new MockHttpError(404, '通知不存在', 'notification_not_found')
  note.isRead = true // 幂等：重复调用保持已读
  return note
})

mockRoute('POST', '/notifications/read-all', () => {
  const updated = mockNotifications.filter((n) => !n.isRead).length
  mockNotifications.forEach((n) => {
    n.isRead = true
  })
  return { updated }
})

// ---- 教师工作台（阶段 6：与 Ninja workspace 路由同构，含审核状态机与同款错误码）----
const REVIEW_ACTIONABLE = ['pending', 'changes_requested']

function findReviewTask(id: number): MockReviewTask {
  const task = mockReviewTasks.find((t) => t.id === id)
  if (!task) throw new MockHttpError(404, '审核任务不存在', 'review_task_not_found')
  return task
}

function assertActionable(task: MockReviewTask): void {
  if (!REVIEW_ACTIONABLE.includes(task.status)) {
    throw new MockHttpError(409, '该审核任务已处理，请勿重复操作', 'review_already_handled')
  }
}

function toReviewTaskListItem(task: MockReviewTask): ReviewTask {
  const { logs: _logs, ...rest } = task
  return rest
}

mockRoute('GET', '/workspace/summary', () => buildWorkspaceSummary())

// 审核队列：分页 + targetType/status 筛选，列表出口剥掉审核日志
mockRoute('GET', '/workspace/review/tasks', (ctx) => {
  const page = Number(ctx.query.get('page') ?? 1)
  const pageSize = Number(ctx.query.get('pageSize') ?? 10)
  const targetType = ctx.query.get('targetType') ?? undefined
  const status = ctx.query.get('status') ?? undefined
  let items = [...mockReviewTasks].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  if (targetType) items = items.filter((t) => t.targetType === targetType)
  if (status) items = items.filter((t) => t.status === status)
  return paginate(items.map(toReviewTaskListItem), page, pageSize)
})

// 静态子路径先于 :id 注册（与 Ninja 侧同样的路由顺序约束）
mockRoute('POST', '/workspace/review/batch-approve', (ctx) => {
  const body = (ctx.body ?? {}) as { ids?: number[]; comment?: string }
  const ids = Array.isArray(body.ids) ? body.ids : []
  const comment = body.comment?.trim() ?? ''
  const skipped: number[] = []
  let processed = 0
  ids.forEach((id) => {
    const task = mockReviewTasks.find((t) => t.id === id)
    if (!task || !REVIEW_ACTIONABLE.includes(task.status)) {
      skipped.push(id)
      return
    }
    flipReviewTask(task, 'approved', 'approve', comment)
    processed += 1
  })
  return { processed, skipped }
})

mockRoute('GET', '/workspace/review/tasks/:id', (ctx) =>
  toReviewTaskDetail(findReviewTask(Number(ctx.params.id))),
)

mockRoute('POST', '/workspace/review/tasks/:id/approve', (ctx) => {
  const task = findReviewTask(Number(ctx.params.id))
  assertActionable(task)
  const comment = ((ctx.body ?? {}) as { comment?: string }).comment?.trim() ?? ''
  return toReviewTaskDetail(flipReviewTask(task, 'approved', 'approve', comment))
})

mockRoute('POST', '/workspace/review/tasks/:id/reject', (ctx) => {
  const reason = ((ctx.body ?? {}) as { reason?: string }).reason?.trim() ?? ''
  if (!reason) throw new MockHttpError(422, '驳回必须填写原因', 'reject_reason_required')
  const task = findReviewTask(Number(ctx.params.id))
  assertActionable(task)
  return toReviewTaskDetail(flipReviewTask(task, 'rejected', 'reject', reason))
})

mockRoute('POST', '/workspace/review/tasks/:id/changes', (ctx) => {
  const reason = ((ctx.body ?? {}) as { reason?: string }).reason?.trim() ?? ''
  if (!reason) throw new MockHttpError(422, '退回修改必须填写意见', 'changes_reason_required')
  const task = findReviewTask(Number(ctx.params.id))
  assertActionable(task)
  return toReviewTaskDetail(flipReviewTask(task, 'changes_requested', 'changes_requested', reason))
})

// 精选：条目走 published/featured 状态机，作品只翻 featured 标记
mockRoute('POST', '/workspace/entries/:id/feature', (ctx) => {
  const entry = mockEntries.find((e) => e.id === Number(ctx.params.id))
  if (!entry) throw new MockHttpError(404, '条目不存在', 'entry_not_found')
  const featured = ctx.query.get('featured') !== 'false'
  if (featured) {
    if (entry.status !== 'published') {
      throw new MockHttpError(409, '仅已发布条目可设为精选', 'entry_not_featureable')
    }
    entry.status = 'featured'
  } else {
    if (entry.status !== 'featured') {
      throw new MockHttpError(409, '该条目当前不是精选状态', 'entry_not_featured')
    }
    entry.status = 'published'
  }
  return { id: entry.id, featured, status: entry.status }
})

mockRoute('POST', '/workspace/works/:id/feature', (ctx) => {
  const work = mockWorks.find((w) => w.id === Number(ctx.params.id))
  if (!work) throw new MockHttpError(404, '作品不存在', 'work_not_found')
  const featured = ctx.query.get('featured') !== 'false'
  work.featured = featured
  const status = featured ? 'featured' : 'published'
  return { id: work.id, featured, status }
})

// 收录为条目：学生投稿条目同步作品 approved → published 正式上线（演示态内存翻转）
mockRoute('POST', '/workspace/works/:id/publish-entry', (ctx) => {
  const work = mockWorks.find((w) => w.id === Number(ctx.params.id))
  if (!work) throw new MockHttpError(404, '作品不存在', 'work_not_found')
  if (!work.entryId) throw new MockHttpError(409, '该作品没有对应的投稿条目', 'work_entry_missing')
  return { id: work.id, entryId: work.entryId, entryTitle: work.title }
})

// 沉淀机制：教师把审核通过的作品收录为文化条目（内存态，entryId 用 9000+workId 假编号）
mockRoute('POST', '/workspace/works/:id/convert-to-entry', (ctx) => {
  const work = mockWorks.find((w) => w.id === Number(ctx.params.id))
  if (!work) throw new MockHttpError(404, '作品不存在', 'work_not_found')
  if (work.status !== 'published' && work.status !== 'featured') {
    throw new MockHttpError(409, '仅审核通过（已发布/精选）的作品可添加到条目', 'work_not_convertible')
  }
  const w = work as unknown as { entryId?: number | null }
  if (w.entryId) throw new MockHttpError(409, '该作品已添加到条目，请勿重复操作', 'work_already_converted')
  const entryId = 9000 + work.id
  w.entryId = entryId
  return { id: work.id, entryId, entryTitle: work.title }
})

// 认领审批
mockRoute('GET', '/workspace/claims', (ctx) => {
  const status = ctx.query.get('status')
  if (!status) return mockClaims
  return mockClaims.filter((c) => c.status === status)
})

function findClaim(id: number) {
  const claim = mockClaims.find((c) => c.id === id)
  if (!claim) throw new MockHttpError(404, '认领申请不存在', 'claim_not_found')
  if (claim.status !== 'pending') {
    throw new MockHttpError(409, '该认领申请已处理', 'claim_already_handled')
  }
  return claim
}

mockRoute('POST', '/workspace/claims/:id/approve', (ctx) => {
  const claim = findClaim(Number(ctx.params.id))
  claim.status = 'approved'
  claim.handledAt = new Date().toISOString()
  return claim
})

mockRoute('POST', '/workspace/claims/:id/reject', (ctx) => {
  const reason = ((ctx.body ?? {}) as { reason?: string }).reason?.trim() ?? ''
  if (!reason) throw new MockHttpError(422, '驳回必须填写原因', 'reject_reason_required')
  const claim = findClaim(Number(ctx.params.id))
  claim.status = 'rejected'
  claim.handledAt = new Date().toISOString()
  return claim
})

// 评论审核：默认待审核，status=all 看全部
mockRoute('GET', '/workspace/comments', (ctx) => {
  const status = ctx.query.get('status') ?? 'pending'
  if (status === 'all') return mockModerationComments
  return mockModerationComments.filter((c) => c.status === status)
})

function findComment(id: number) {
  const comment = mockModerationComments.find((c) => c.id === id)
  if (!comment) throw new MockHttpError(404, '评论不存在', 'comment_not_found')
  return comment
}

mockRoute('POST', '/workspace/comments/:id/approve', (ctx) => {
  const comment = findComment(Number(ctx.params.id))
  if (comment.status === 'visible') {
    throw new MockHttpError(409, '评论已是目标状态，无需重复操作', 'comment_status_redundant')
  }
  comment.status = 'visible'
  return comment
})

mockRoute('POST', '/workspace/comments/:id/hide', (ctx) => {
  const comment = findComment(Number(ctx.params.id))
  if (comment.status === 'hidden') {
    throw new MockHttpError(409, '评论已是目标状态，无需重复操作', 'comment_status_redundant')
  }
  comment.status = 'hidden'
  return comment
})

// 教学看板 7 图（确定性序列，days 仅收窄使用曲线窗口）
mockRoute('GET', '/workspace/dashboard/usage', (ctx) =>
  buildUsageCurve(Number(ctx.query.get('days') ?? 30)),
)
mockRoute('GET', '/workspace/dashboard/word-cloud', () => mockWordCloud)
mockRoute('GET', '/workspace/dashboard/difficult', () => mockDifficultTopics)
mockRoute('GET', '/workspace/dashboard/submit-types', () => mockSubmitTypes)
mockRoute('GET', '/workspace/dashboard/quality', () => mockQualityDistribution)

const rosterStudentIds = new Set(mockClasses.flatMap((c) => c.students.map((s) => s.id)))

mockRoute('GET', '/workspace/dashboard/learning-profile', (ctx) => {
  const studentId = Number(ctx.query.get('studentId'))
  if (!rosterStudentIds.has(studentId)) {
    throw new MockHttpError(404, '学生不存在', 'student_not_found')
  }
  return getMockLearningProfile(studentId)
})

// 需关注名单：未解除优先，其次按创建时间倒序（与后端 order_by 同口径）
mockRoute('GET', '/workspace/watchlist', () =>
  [...mockWatchlist].sort((a, b) =>
    Number(a.isResolved) - Number(b.isResolved) || b.createdAt.localeCompare(a.createdAt),
  ),
)

const WATCH_LEVELS: WatchLevel[] = ['info', 'warning', 'danger']

mockRoute('POST', '/workspace/watchlist', (ctx) => {
  const body = (ctx.body ?? {}) as { studentId?: number; level?: WatchLevel; reason?: string }
  if (!body.studentId || !rosterStudentIds.has(body.studentId)) {
    throw new MockHttpError(404, '学生不存在', 'student_not_found')
  }
  if (!body.level || !WATCH_LEVELS.includes(body.level)) {
    throw new MockHttpError(422, '关注级别仅支持 info/warning/danger', 'invalid_watch_level')
  }
  if (mockWatchlist.some((w) => w.studentId === body.studentId)) {
    throw new MockHttpError(409, '该学生已在你的关注名单中', 'watchlist_duplicate')
  }
  return addMockWatchlist(body.studentId, body.level, body.reason?.trim() ?? '')
})

mockRoute('POST', '/workspace/watchlist/:id/resolve', (ctx) => {
  const item = mockWatchlist.find((w) => w.id === Number(ctx.params.id))
  if (!item) throw new MockHttpError(404, '关注记录不存在', 'watchlist_not_found')
  item.isResolved = true // 幂等：重复解除保持已解除
  return item
})

// 班级与学生
// mock 权限口径与后端一致：教师只能查看属于自己的班级，管理员可见全部
const MOCK_TEACHER_CLASS_IDS: Record<string, number[]> = {
  王明远: [5101, 5103],
  沈知微: [5102],
}

const ownedMockClassIds = (): Set<number> => {
  if (mockSession.role !== 'teacher') return new Set(mockClasses.map((c) => c.id))
  return new Set(MOCK_TEACHER_CLASS_IDS[mockSession.displayName] ?? [])
}

mockRoute('GET', '/workspace/classes', () => {
  const owned = ownedMockClassIds()
  return mockClasses
    .filter((c) => owned.has(c.id))
    .map(({ students: _students, ...info }) => info)
})

mockRoute('GET', '/workspace/classes/:id/students', (ctx) => {
  const clazz = mockClasses.find((c) => c.id === Number(ctx.params.id))
  if (!clazz) throw new MockHttpError(404, '班级不存在', 'class_not_found')
  if (!ownedMockClassIds().has(clazz.id)) {
    throw new MockHttpError(403, '只能查看自己班级的学生明细', 'class_not_owned')
  }
  return clazz.students
})

// 班级归属链路（mock）：教师建班 / 邀请码 / 学生凭码入班
let mockClassSeq = 5103
const mockMyMemberships: { classId: number; joinedAt: string }[] = []
const mockInviteCode = (id: number) =>
  mockClasses.find((c) => c.id === id)?.inviteCode ??
  Array.from({ length: 8 }, () => '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random() * 32)]).join('')

mockRoute('POST', '/workspace/classes', (ctx) => {
  if (mockSession.role !== 'teacher' && mockSession.role !== 'admin') {
    throw new MockHttpError(403, '只有教师可以建立班级', 'forbidden_role')
  }
  const body = (ctx.body ?? {}) as { name?: string; school?: string }
  const name = (body.name ?? '').trim()
  const school = (body.school ?? mockSession.school ?? '').trim()
  if (!name) throw new MockHttpError(422, '班级名称不能为空', 'class_name_required')
  const clazz = {
    id: mockClassSeq++,
    name,
    school,
    teacherName: mockSession.displayName,
    studentCount: 0,
    inviteCode: mockInviteCode(0),
    students: [],
  }
  mockClasses.push(clazz)
  return {
    id: clazz.id,
    name: clazz.name,
    school: clazz.school,
    inviteCode: clazz.inviteCode,
    createdAt: new Date().toISOString(),
  }
})

mockRoute('POST', '/workspace/classes/join', (ctx) => {
  if (mockSession.role !== 'student') {
    throw new MockHttpError(403, '只有学生可以加入班级', 'forbidden_role')
  }
  const body = (ctx.body ?? {}) as { inviteCode?: string }
  const code = (body.inviteCode ?? '').trim().toUpperCase()
  const clazz = mockClasses.find((c) => c.inviteCode && c.inviteCode.toUpperCase() === code)
  if (!code) throw new MockHttpError(422, '请输入入班邀请码', 'invite_code_required')
  if (!clazz) throw new MockHttpError(404, '邀请码无效，请向带班教师确认', 'invite_code_invalid')
  if (mockMyMemberships.some((m) => m.classId === clazz.id)) {
    throw new MockHttpError(409, '你已在该班级中，无需重复加入', 'already_in_class')
  }
  const joinedAt = new Date().toISOString()
  mockMyMemberships.push({ classId: clazz.id, joinedAt })
  mockSession.school = clazz.school
  mockSession.className = clazz.name
  return {
    id: clazz.id,
    name: clazz.name,
    school: clazz.school,
    teacherName: clazz.teacherName,
    studentCount: clazz.studentCount,
    joinedAt,
  }
})

mockRoute('GET', '/workspace/classes/mine', () =>
  mockMyMemberships.map((m) => {
    const clazz = mockClasses.find((c) => c.id === m.classId)!
    return {
      id: clazz.id,
      name: clazz.name,
      school: clazz.school,
      teacherName: clazz.teacherName,
      studentCount: clazz.studentCount,
      joinedAt: m.joinedAt,
    }
  }),
)

mockRoute('POST', '/workspace/classes/:id/invite-code/refresh', (ctx) => {
  const clazz = mockClasses.find((c) => c.id === Number(ctx.params.id))
  if (!clazz) throw new MockHttpError(404, '班级不存在', 'class_not_found')
  clazz.inviteCode = mockInviteCode(0)
  return {
    id: clazz.id,
    name: clazz.name,
    school: clazz.school,
    inviteCode: clazz.inviteCode,
    createdAt: new Date().toISOString(),
  }
})

// ---------- 地图组件运营（控制台：城市地标图标 CRUD） ----------
const LANDMARK_PRESET_KEYS = [
  'hall', 'skyline', 'red-pavilion', 'temple', 'statue', 'courtyard',
  'village', 'pavilion', 'pottery', 'lighthouse', 'monument', 'peony', 'pagoda',
]
const LANDMARK_LABEL_POS = ['top', 'bottom', 'left', 'right']

function validateLandmarkName(name: string | undefined | null): string {
  const clean = (name ?? '').trim()
  if (!clean) throw new MockHttpError(422, '地标名称不能为空', 'landmark_name_required')
  if (clean.length > 32) throw new MockHttpError(422, '地标名称最多 32 个字', 'landmark_name_too_long')
  return clean
}

function validateLandmarkPreset(preset: string | undefined | null): string {
  const clean = (preset ?? '').trim()
  if (clean && !LANDMARK_PRESET_KEYS.includes(clean)) {
    throw new MockHttpError(422, `内置图标不存在：${clean}`, 'landmark_preset_invalid')
  }
  return clean
}

function validateLandmarkLabelPos(value: string | undefined | null, label: string): string {
  const clean = (value ?? '').trim()
  if (clean && !LANDMARK_LABEL_POS.includes(clean)) {
    throw new MockHttpError(422, `${label}仅支持 top/bottom/left/right 或留空`, 'landmark_label_pos_invalid')
  }
  return clean
}

function assertLandmarkVisibility(desktop: boolean, mobile: boolean): void {
  if (!desktop && !mobile) {
    throw new MockHttpError(422, '桌面端与移动端至少保留一端显示', 'landmark_visibility_invalid')
  }
}

function assertLandmarkImage(presetKey: string, imageId: number | null): void {
  if (!presetKey && imageId === null) {
    throw new MockHttpError(422, '请选择内置图标或上传自定义图标', 'landmark_image_required')
  }
}

function resolveLandmarkMedia(imageId: number | null | undefined): { imageId: number | null; imageUrl: string | null } {
  if (imageId === null || imageId === undefined) return { imageId: null, imageUrl: null }
  const url = resolveMockMediaUrl(imageId)
  if (url === undefined) throw new MockHttpError(422, `图片媒体不存在：${imageId}`, 'media_not_found')
  return { imageId, imageUrl: url }
}

function assertLandmarkSlotFree(
  adcode: number,
  desktop: boolean,
  mobile: boolean,
  active: boolean,
  excludeId?: number,
): void {
  if (!active) return
  const siblings = mockMapLandmarks.filter((l) => l.adcode === adcode && l.isActive && l.id !== excludeId)
  if (desktop && siblings.some((l) => l.showOnDesktop)) {
    throw new MockHttpError(
      422,
      '该城市桌面端已有启用中的地标图标，请先停用或关闭原图标的桌面端显示',
      'landmark_slot_conflict',
    )
  }
  if (mobile && siblings.some((l) => l.showOnMobile)) {
    throw new MockHttpError(
      422,
      '该城市移动端已有启用中的地标图标，请先停用或关闭原图标的移动端显示',
      'landmark_slot_conflict',
    )
  }
}

mockRoute('GET', '/console/map-landmarks', (ctx) => {
  const cityAdcode = Number(ctx.query.get('cityAdcode') ?? 0)
  return listMockLandmarks(cityAdcode || undefined)
})

mockRoute('POST', '/console/map-landmarks', (ctx) => {
  const body = (ctx.body ?? {}) as MapLandmarkCreate
  const region = mockRegions.find((r) => r.adcode === body.adcode)
  if (!region) throw new MockHttpError(422, `城市不存在：${body.adcode}`, 'landmark_city_invalid')
  const name = validateLandmarkName(body.name)
  const presetKey = validateLandmarkPreset(body.presetKey)
  const media = resolveLandmarkMedia(body.imageId)
  assertLandmarkImage(presetKey, media.imageId)
  const labelPosDesk = validateLandmarkLabelPos(body.labelPosDesk, '桌面端标签位置')
  const labelPosMobile = validateLandmarkLabelPos(body.labelPosMobile, '移动端标签位置')
  const showOnDesktop = body.showOnDesktop ?? true
  const showOnMobile = body.showOnMobile ?? true
  assertLandmarkVisibility(showOnDesktop, showOnMobile)
  const isActive = body.isActive ?? true
  assertLandmarkSlotFree(region.adcode, showOnDesktop, showOnMobile, isActive)
  const row: ConsoleMapLandmark = {
    id: nextLandmarkId(),
    adcode: region.adcode,
    cityName: region.name,
    name,
    presetKey,
    imageId: media.imageId,
    imageUrl: media.imageUrl,
    showOnDesktop,
    showOnMobile,
    labelPosDesk,
    labelPosMobile,
    sortOrder: body.sortOrder ?? 0,
    isActive,
    updatedAt: new Date().toISOString(),
  }
  mockMapLandmarks.push(row)
  appendConsoleAudit('landmark_create', 'landmark', row.id, {
    adcode: region.adcode,
    cityName: region.name,
    name,
    presetKey,
    imageId: media.imageId,
    showOnDesktop,
    showOnMobile,
    isActive,
  })
  return row
})

mockRoute('PATCH', '/console/map-landmarks/:id', (ctx) => {
  const row = findMockLandmark(Number(ctx.params.id))
  if (!row) throw new MockHttpError(404, '地标图标不存在', 'landmark_not_found')
  const body = (ctx.body ?? {}) as MapLandmarkUpdate
  if (!Object.keys(body).length) throw new MockHttpError(422, '没有需要更新的字段', 'empty_update')

  const nextName = body.name !== undefined ? validateLandmarkName(body.name) : row.name
  const nextPreset = body.presetKey !== undefined ? validateLandmarkPreset(body.presetKey) : row.presetKey
  let nextImageId = row.imageId
  let nextImageUrl = row.imageUrl
  if ('imageId' in body) {
    const media = resolveLandmarkMedia(body.imageId)
    nextImageId = media.imageId
    nextImageUrl = media.imageUrl
  }
  assertLandmarkImage(nextPreset, nextImageId)
  const nextDesk = body.showOnDesktop !== undefined ? Boolean(body.showOnDesktop) : row.showOnDesktop
  const nextMobile = body.showOnMobile !== undefined ? Boolean(body.showOnMobile) : row.showOnMobile
  assertLandmarkVisibility(nextDesk, nextMobile)
  const nextLabelDesk =
    body.labelPosDesk !== undefined ? validateLandmarkLabelPos(body.labelPosDesk, '桌面端标签位置') : row.labelPosDesk
  const nextLabelMobile =
    body.labelPosMobile !== undefined
      ? validateLandmarkLabelPos(body.labelPosMobile, '移动端标签位置')
      : row.labelPosMobile
  const nextSort = body.sortOrder !== undefined && body.sortOrder !== null ? body.sortOrder : row.sortOrder
  const nextActive = body.isActive !== undefined ? Boolean(body.isActive) : row.isActive
  assertLandmarkSlotFree(row.adcode, nextDesk, nextMobile, nextActive, row.id)

  const changes: Record<string, { from: unknown; to: unknown }> = {}
  const compare = (key: string, from: unknown, to: unknown) => {
    if (from !== to) changes[key] = { from, to }
  }
  compare('name', row.name, nextName)
  compare('presetKey', row.presetKey, nextPreset)
  compare('imageId', row.imageId, nextImageId)
  compare('showOnDesktop', row.showOnDesktop, nextDesk)
  compare('showOnMobile', row.showOnMobile, nextMobile)
  compare('labelPosDesk', row.labelPosDesk, nextLabelDesk)
  compare('labelPosMobile', row.labelPosMobile, nextLabelMobile)
  compare('sortOrder', row.sortOrder, nextSort)
  compare('isActive', row.isActive, nextActive)
  if (Object.keys(changes).length) {
    row.name = nextName
    row.presetKey = nextPreset
    row.imageId = nextImageId
    row.imageUrl = nextImageUrl
    row.showOnDesktop = nextDesk
    row.showOnMobile = nextMobile
    row.labelPosDesk = nextLabelDesk
    row.labelPosMobile = nextLabelMobile
    row.sortOrder = nextSort
    row.isActive = nextActive
    row.updatedAt = new Date().toISOString()
    appendConsoleAudit('landmark_update', 'landmark', row.id, { changes })
  }
  return row
})

mockRoute('DELETE', '/console/map-landmarks/:id', (ctx) => {
  const id = Number(ctx.params.id)
  const idx = mockMapLandmarks.findIndex((l) => l.id === id)
  if (idx < 0) throw new MockHttpError(404, '地标图标不存在', 'landmark_not_found')
  const [removed] = mockMapLandmarks.splice(idx, 1)
  appendConsoleAudit('landmark_delete', 'landmark', id, {
    adcode: removed.adcode,
    cityName: removed.cityName,
    name: removed.name,
    presetKey: removed.presetKey,
    imageId: removed.imageId,
  })
  return { message: '地标图标已删除', code: 'ok' }
})

// ---------- 首页背景运营（控制台：单例读写） ----------
mockRoute('GET', '/console/home-background', () => getMockConsoleHomeBackground())

mockRoute('PATCH', '/console/home-background', (ctx) => {
  const body = (ctx.body ?? {}) as HomeBackgroundUpdate
  if (!Object.keys(body).length) {
    throw new MockHttpError(422, '没有需要更新的字段', 'empty_update')
  }
  if (body.presetKey !== undefined && !HOME_BG_PRESET_KEYS.includes(body.presetKey)) {
    throw new MockHttpError(
      422,
      `首页背景预设仅支持 ${HOME_BG_PRESET_KEYS.join('/')}`,
      'home_background_preset_invalid',
    )
  }
  const { row, changes } = updateMockHomeBackground(body)
  if (Object.keys(changes).length) {
    appendConsoleAudit('home_background_update', 'home_background', 1, { changes })
  }
  return row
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
