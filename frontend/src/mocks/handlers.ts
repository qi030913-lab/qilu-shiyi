import type { PageResult, EntrySummary, ReviewTask, User, UserRole, WatchLevel } from '@/types'
import { mockRoute, type MockContext } from './registry'
import { apaCitation, gbCitation } from '@/utils/citation'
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
import {
  aiCapabilities,
  createMockConversation,
  mockAiConversations,
  mockAsk,
  removeMockConversation,
  suggestedQuestions,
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
import type { ConsoleUser, ConsoleUserCreate, ConsoleUserUpdate } from '@/types'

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
  const body = (ctx.body ?? {}) as { reason?: string }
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
  const body = (ctx.body ?? {}) as { username?: string }
  const username = body.username ?? 'new_user'
  mockSession = { id: 2, username, displayName: '新同学', role: 'student' }
  return { token: `mock-token-${username}`, user: mockSession }
})

mockRoute('GET', '/users/me', () => mockSession)

// ---- AI 助手：关键词匹配 mock 引擎 + 内存会话池（与后端 ai 端点同构）----
mockRoute('GET', '/ai/suggestions', () => suggestedQuestions)
mockRoute('GET', '/ai/capabilities', () => aiCapabilities)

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
mockRoute('GET', '/workspace/classes', () =>
  mockClasses.map(({ students: _students, ...info }) => info),
)

mockRoute('GET', '/workspace/classes/:id/students', (ctx) => {
  const clazz = mockClasses.find((c) => c.id === Number(ctx.params.id))
  if (!clazz) throw new MockHttpError(404, '班级不存在', 'class_not_found')
  return clazz.students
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
