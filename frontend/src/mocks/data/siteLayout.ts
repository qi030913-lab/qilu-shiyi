// C5 站点装修 mock 内存池：SiteLayout 单例双 JSON 树，刷新页面即重置。
// 与后端 apps/siteops/services.py 同构：草稿/发布/version 乐观锁/预览四态；
// 白名单校验的 mock 精简版（validateMockLayoutTree）与后端同错误码，完整深合并由真实后端兜底。
import { cloneDefaultLayout } from '@/constants/siteLayout'
import type { SiteLayoutConsole, SiteLayoutTree } from '@/types'

interface MockSiteLayoutRow {
  draft: SiteLayoutTree
  published: SiteLayoutTree
  version: number
  draftUpdatedByName: string | null
  draftUpdatedAt: string | null
  publishedByName: string | null
  publishedAt: string | null
}

const ADMIN_NAME = '平台管理员'

const NAV_MAIN_KEYS = ['home', 'map', 'entries', 'ai', 'works', 'workspace', 'about']
const NAV_MOBILE_KEYS = ['home', 'map', 'entries', 'ai', 'account']
const SECTION_KEYS = ['hero', 'cats', 'board', 'strip', 'aiBanner']
const STRIP_TAB_KEYS = ['featured', 'latest', 'works', 'teacher', 'hot']
const STATUS_CHIP_KEYS = ['all', 'published', 'featured', 'continuation']
const TOPIC_CHIP_KEYS = ['yellow_river', 'grand_canal', 'red']
const SOURCE_CHIP_KEYS = ['course', 'academy', 'society']
const ROOT_KEYS = ['branding', 'nav', 'home']

const isoNow = (): string => new Date().toISOString()
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const isInt = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value)

function seed(): MockSiteLayoutRow {
  const tree = cloneDefaultLayout()
  return {
    draft: tree,
    published: structuredClone(tree),
    version: 0,
    draftUpdatedByName: null,
    draftUpdatedAt: null,
    publishedByName: null,
    publishedAt: null,
  }
}

export const mockSiteLayout: MockSiteLayoutRow = seed()

// 单测收尾复位：内存池是模块级单例，跨用例必须手动回到播种态
export function resetMockSiteLayout(): void {
  Object.assign(mockSiteLayout, seed())
}

export function getMockConsoleLayout(): SiteLayoutConsole {
  return {
    draft: structuredClone(mockSiteLayout.draft),
    published: structuredClone(mockSiteLayout.published),
    version: mockSiteLayout.version,
    draftUpdatedAt: mockSiteLayout.draftUpdatedAt,
    draftUpdatedByName: mockSiteLayout.draftUpdatedByName,
    publishedAt: mockSiteLayout.publishedAt,
    publishedByName: mockSiteLayout.publishedByName,
  }
}

export function saveMockDraft(tree: SiteLayoutTree): SiteLayoutConsole {
  mockSiteLayout.draft = structuredClone(tree)
  mockSiteLayout.draftUpdatedByName = ADMIN_NAME
  mockSiteLayout.draftUpdatedAt = isoNow()
  return getMockConsoleLayout()
}

// 版本比对在 handlers 内完成（需要抛 MockHttpError），此处只做单事务复制 + 版本推进
export function publishMockLayout(): SiteLayoutConsole {
  mockSiteLayout.published = structuredClone(mockSiteLayout.draft)
  mockSiteLayout.version += 1
  mockSiteLayout.publishedByName = ADMIN_NAME
  mockSiteLayout.publishedAt = isoNow()
  return getMockConsoleLayout()
}

export function resetMockDraft(): SiteLayoutConsole {
  mockSiteLayout.draft = structuredClone(mockSiteLayout.published)
  mockSiteLayout.draftUpdatedByName = ADMIN_NAME
  mockSiteLayout.draftUpdatedAt = isoNow()
  return getMockConsoleLayout()
}

// 公开读：published 出口克隆，防止组件意外写回内存池；preview 直读 draft
export function getPublicMockLayout(preview: boolean): SiteLayoutTree {
  return structuredClone(preview ? mockSiteLayout.draft : mockSiteLayout.published)
}

function checkKeyed(
  items: unknown,
  allowed: string[],
  path: string,
): string | null {
  if (!Array.isArray(items) || items.length === 0) return `${path} 必须是非空数组`
  const seen = new Set<string>()
  for (const item of items) {
    if (!isRecord(item)) return `${path} 每一项必须是对象`
    const key = item.key
    if (typeof key !== 'string' || !allowed.includes(key)) {
      return `${path} 含非法或缺失 key：${String(key)}`
    }
    if (seen.has(key)) return `${path} key 重复：${key}`
    seen.add(key)
  }
  const missing = allowed.filter((key) => !seen.has(key))
  if (missing.length) return `${path} 缺少必需 key：${missing.join(',')}`
  return null
}

function checkGrid(grid: unknown, path: string, breakpoints: string[]): string | null {
  if (!isRecord(grid)) return `${path} 必须是对象`
  const unknown = Object.keys(grid).filter((key) => !breakpoints.includes(key))
  if (unknown.length) return `${path} 含未知断点：${unknown.join(',')}`
  for (const [breakpoint, columns] of Object.entries(grid)) {
    if (typeof columns === 'boolean' || !isInt(columns) || columns < 1 || columns > 12) {
      return `${path}.${breakpoint} 列数必须是 1-12 的整数`
    }
  }
  return null
}

// mock 精简白名单：拦会打断前台 key 分支的脏树与越界数值；
// 叶子必填字符串、footerGroups 等长尾规则由真实后端的 validate_tree 兜底
export function validateMockLayoutTree(tree: unknown): string | null {
  if (!isRecord(tree)) return '装修树必须是 JSON 对象'
  const unknownTop = Object.keys(tree).filter((key) => !ROOT_KEYS.includes(key))
  if (unknownTop.length) return `装修树 $ 含未知键：${unknownTop.join(',')}`

  const nav = tree.nav
  if (!isRecord(nav)) return 'nav 必须是对象'
  const navError =
    checkKeyed(nav.main, NAV_MAIN_KEYS, 'nav.main') ??
    checkKeyed(nav.mobile, NAV_MOBILE_KEYS, 'nav.mobile')
  if (navError) return navError
  const quick = nav.footerQuick
  if (isRecord(quick) && (isInt(quick.sliceStart) && isInt(quick.sliceEnd))) {
    if (!(0 <= quick.sliceStart && quick.sliceStart < quick.sliceEnd && quick.sliceEnd <= NAV_MAIN_KEYS.length)) {
      return 'nav.footerQuick 切片倒置或越界'
    }
  }

  const home = tree.home
  if (!isRecord(home)) return 'home 必须是对象'
  const sectionError = checkKeyed(home.sections, SECTION_KEYS, 'home.sections')
  if (sectionError) return sectionError

  const strip = home.strip
  if (isRecord(strip)) {
    if (typeof strip.pageSize === 'boolean' || !isInt(strip.pageSize) || strip.pageSize < 1 || strip.pageSize > 24) {
      return 'home.strip.pageSize 必须是 1-24 的整数'
    }
    const tabError = checkKeyed(strip.tabs, STRIP_TAB_KEYS, 'home.strip.tabs')
    if (tabError) return tabError
    const gridError = checkGrid(strip.grid, 'home.strip.grid', ['base', 'xl', 'lg', 'md', 'sm'])
    if (gridError) return gridError
  }

  const cats = home.cats
  if (isRecord(cats)) {
    const gridError = checkGrid(cats.grid, 'home.cats.grid', ['base', 'lg'])
    if (gridError) return gridError
  }

  const panel = home.filterPanel
  if (isRecord(panel)) {
    const chipError =
      checkKeyed(panel.statusChips, STATUS_CHIP_KEYS, 'home.filterPanel.statusChips') ??
      checkKeyed(panel.topicChips, TOPIC_CHIP_KEYS, 'home.filterPanel.topicChips') ??
      checkKeyed(panel.sourceChips, SOURCE_CHIP_KEYS, 'home.filterPanel.sourceChips')
    if (chipError) return chipError
  }
  return null
}
