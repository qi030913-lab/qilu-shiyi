// C4 站点运营 mock 内存池：公告 / Banner / AI 运营内容（刷新页面即重置）
// 与后端 apps/siteops + apps/console/siteops.py 同构；校验与结构化错误在 handlers 内完成，
// 本文件只承载池与纯变更。公告/Banner 零行播种，保证 mock 首页与匿名 e2e 零视觉变化。
import type {
  AiContentKey,
  Announcement,
  ConsoleBanner,
  NewsItem,
  PublicAnnouncement,
  PublicBanner,
} from '@/types'
import { aiCapabilities, suggestedQuestions } from './ai'
import { latestNews } from './stats'

const isoNow = (): string => new Date().toISOString()

// 探针 id 段避开既有池：用户 82xx/90xx、治理条目 91xx、会话 82xx/83xx
let announcementSeq = 9300
let bannerSeq = 9400

export function nextAnnouncementId(): number {
  return ++announcementSeq
}

export function nextBannerId(): number {
  return ++bannerSeq
}

// ---------- 公告池（零行） ----------
export const mockAnnouncements: Announcement[] = []

export function findMockAnnouncement(id: number): Announcement | undefined {
  return mockAnnouncements.find((a) => a.id === id)
}

// 公开可见集：与后端 services.get_public_announcements 同口径
// （published + 生效窗口；preview 并入全部行）。mock 通道无登录态，不模拟 403，角色拦截在路由守卫。
export function publicMockAnnouncements(preview = false): Announcement[] {
  const now = Date.now()
  const rows = mockAnnouncements.filter((a) => {
    if (preview) return true
    if (a.status !== 'published') return false
    if (a.publishAt && new Date(a.publishAt).getTime() > now) return false
    if (a.expireAt && new Date(a.expireAt).getTime() < now) return false
    return true
  })
  rows.sort(
    (a, b) =>
      Number(b.isPinned) - Number(a.isPinned) ||
      (b.createdAt ?? '').localeCompare(a.createdAt ?? '') ||
      b.id - a.id,
  )
  return rows
}

export function toPublicAnnouncement(a: Announcement): PublicAnnouncement {
  return {
    id: a.id,
    title: a.title,
    content: a.content,
    isPinned: a.isPinned,
    publishAt: a.publishAt,
    createdAt: a.createdAt,
  }
}

// ---------- Banner 池（零行） ----------
export const mockBanners: ConsoleBanner[] = []

export function findMockBanner(id: number): ConsoleBanner | undefined {
  return mockBanners.find((b) => b.id === id)
}

// mock 通道的媒体登记表：mockUploadImage 落表，Banner 外键校验据此模拟 media_not_found
const mockMediaLibrary = new Map<number, string>()

export function registerMockMedia(id: number, url: string): void {
  mockMediaLibrary.set(id, url)
}

export function resolveMockMediaUrl(imageId: number): string | undefined {
  return mockMediaLibrary.get(imageId)
}

export function publicMockBanners(preview = false): ConsoleBanner[] {
  const rows = mockBanners.filter((b) => preview || (b.isActive && b.position === 'home_hero'))
  rows.sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id)
  return rows
}

export function toPublicBanner(b: ConsoleBanner): PublicBanner {
  return { id: b.id, title: b.title, imageUrl: b.imageUrl, linkUrl: b.linkUrl, sortOrder: b.sortOrder }
}

// ---------- AI 运营内容池：迁移播种等价物，深拷贝避免编辑回写静态常量 ----------
export const mockAiContent: Array<{
  key: AiContentKey
  payload: unknown[]
  updatedByName: string | null
  updatedAt: string | null
}> = [
  {
    key: 'suggested_questions',
    payload: structuredClone(suggestedQuestions),
    updatedByName: null,
    updatedAt: null,
  },
  {
    key: 'capabilities',
    payload: structuredClone(aiCapabilities),
    updatedByName: null,
    updatedAt: null,
  },
]

export const AI_CONTENT_KEYS: AiContentKey[] = ['suggested_questions', 'capabilities']

export function findMockAiContent(key: string) {
  return mockAiContent.find((item) => item.key === key)
}

// DB 优先读法的 mock 等价：池内行缺失时回落静态常量（与后端 services.get_ai_payload 同构）
export function getMockAiPayload(key: string): unknown[] {
  const row = findMockAiContent(key)
  if (row) return row.payload
  if (key === 'suggested_questions') return suggestedQuestions
  if (key === 'capabilities') return aiCapabilities
  return []
}

// 纯函数结构校验：返回错误文案即非法；与后端 services.validate_ai_payload 同规则
export function validateAiPayload(key: string, payload: unknown): string | null {
  if (!Array.isArray(payload) || payload.length === 0) {
    return 'AI 内容载荷必须是非空数组'
  }
  if (key === 'suggested_questions') {
    const valid = payload.every(
      (item) =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as { group?: unknown }).group === 'string' &&
        ((item as { group: string }).group ?? '').trim().length > 0 &&
        Array.isArray((item as { questions?: unknown }).questions) &&
        ((item as { questions: unknown[] }).questions.length > 0) &&
        (item as { questions: unknown[] }).questions.every(
          (q) => typeof q === 'string' && q.trim().length > 0,
        ),
    )
    return valid ? null : '推荐提问须为 {group: string, questions: string[]} 结构且不能为空'
  }
  if (key === 'capabilities') {
    const required = ['key', 'title', 'desc', 'icon'] as const
    const valid = payload.every(
      (item) =>
        typeof item === 'object' &&
        item !== null &&
        required.every(
          (field) =>
            typeof (item as Record<string, unknown>)[field] === 'string' &&
            String((item as Record<string, unknown>)[field]).trim().length > 0,
        ),
    )
    return valid ? null : '能力卡须为 {key, title, desc, icon} 全字符串结构且不能为空'
  }
  return 'AI 内容 key 不存在'
}

// ---------- /news 合并：与后端 stats.latest_news 同口径（置顶优先，最多 5 条，id 重排） ----------
type NewsRow = NewsItem & { _pinned?: boolean }

export function buildMockNews(): NewsItem[] {
  const items: NewsRow[] = latestNews.map((n) => ({ ...n }))
  for (const a of publicMockAnnouncements()) {
    items.push({
      id: 0,
      title: a.title,
      date: (a.createdAt ?? '').slice(0, 10),
      dot: 'ochre',
      type: 'announcement',
      _pinned: a.isPinned,
    })
  }
  items.sort(
    (x, y) =>
      Number(y._pinned ?? false) - Number(x._pinned ?? false) ||
      (y.date > x.date ? 1 : y.date < x.date ? -1 : 0),
  )
  // rest 内仍带占位 id:0，显式 id 必须放在展开之后才能真正覆盖
  return items.slice(0, 5).map(({ _pinned: _omitted, ...rest }, idx) => ({ ...rest, id: idx + 1 }))
}

// 供新建出口复用的时间戳
export { isoNow }
