// C3 内容治理 mock 内存池：条目全状态、分类词表、人工关系边、数字展览（刷新页面即重置）
// 与后端 apps/console 三个子路由同构；校验与结构化错误在 handlers 内完成，本文件只承载池与纯变更
import type {
  ConsoleCategory,
  ConsoleCurationReview,
  ConsoleEntry,
  ConsoleExhibition,
  ConsoleExhibitionItem,
  ConsoleRelation,
  ConsoleTag,
  ConsoleTopic,
  CurationReviewInput,
  EntryDetail,
  EntryStatus,
  ExhibitionStatus,
  RelationCreate,
} from '@/types'
import { categorySubtitles } from '@/constants/labels'
import { mockCategories } from './categories'
import { mockEntries } from './entries'
import { mockWorks } from './works'
import { MOCK_ADMIN_ID } from './console'

// 控制台仅可编目人工边；related/similar 归规则种子所有，与后端 entries.py 常量同名同义
export const MANUAL_RELATION_TYPES = ['continuation', 'origin']
export const SEED_OWNED_RELATION_TYPES = ['related', 'similar']
export const GOVERN_ENTRY_STATUSES: EntryStatus[] = ['draft', 'pending', 'published', 'featured', 'rejected']
export const EXHIBITION_STATUSES: ExhibitionStatus[] = ['draft', 'published', 'archived']
export const MAX_TAGS_PER_ENTRY = 10

const isoNow = (): string => new Date().toISOString()

// 演示池时间戳是 'YYYY-MM-DD HH:mm'，治理出口统一转 ISO，贴近后端 Ninja 序列化
function toIso(value: string): string {
  return new Date(value.replace(' ', 'T')).toISOString()
}

// ---------- 条目池：14 条公开演示条目 + 4 条治理探针（pending/rejected/draft/软删各一） ----------
function toGovernEntry(entry: EntryDetail): ConsoleEntry {
  return {
    id: entry.id,
    title: entry.title,
    categoryKey: entry.categoryKey,
    categoryLabel: entry.categoryLabel,
    regionName: entry.regionName,
    adcode: entry.adcode,
    summary: entry.summary,
    content: entry.content,
    tags: [...entry.tags],
    status: entry.status,
    cover: entry.cover ?? null,
    authorName: entry.authorName ?? null,
    school: entry.school ?? null,
    viewCount: entry.viewCount,
    likeCount: entry.likeCount,
    commentCount: 0,
    isSynthetic: true,
    deleted: false,
    updatedAt: toIso(entry.updatedAt),
    createdAt: toIso(entry.updatedAt),
  }
}

const probeBase = {
  regionName: '济南市历下区',
  adcode: 370102,
  summary: '治理演示探针：用于展示控制台的全状态检索与软删恢复链路。',
  content: '这是一条由 mock 通道内置的治理演示条目，仅存在于浏览器内存池中，刷新后复位。',
  cover: null,
  authorName: '演示同学',
  school: '济南市历下区实验小学',
  viewCount: 0,
  likeCount: 0,
  commentCount: 0,
  isSynthetic: true,
}

const probeEntries: ConsoleEntry[] = [
  {
    ...probeBase,
    id: 9101,
    title: '【治理演示】待审核的庙会采风条目',
    categoryKey: 'festival',
    categoryLabel: '岁时礼俗',
    tags: ['庙会', '采风'],
    status: 'pending',
    deleted: false,
    updatedAt: isoNow(),
    createdAt: isoNow(),
  },
  {
    ...probeBase,
    id: 9102,
    title: '【治理演示】被驳回的乡音录音条目',
    categoryKey: 'dialect',
    categoryLabel: '齐鲁乡音',
    tags: ['方言', '录音'],
    status: 'rejected',
    deleted: false,
    updatedAt: isoNow(),
    createdAt: isoNow(),
  },
  {
    ...probeBase,
    id: 9103,
    title: '【治理演示】草稿：胶东边城口述史',
    categoryKey: 'memory',
    categoryLabel: '故园记忆',
    tags: ['口述史'],
    status: 'draft',
    deleted: false,
    updatedAt: isoNow(),
    createdAt: isoNow(),
  },
  {
    ...probeBase,
    id: 9104,
    title: '【治理演示】已软删的老街照片条目',
    categoryKey: 'street',
    categoryLabel: '街头巷尾',
    tags: ['老街', '照片'],
    status: 'published',
    deleted: true,
    updatedAt: isoNow(),
    createdAt: isoNow(),
  },
]

export const mockGovernEntries: ConsoleEntry[] = [...mockEntries.map(toGovernEntry), ...probeEntries]

export function findGovernEntry(id: number): ConsoleEntry | undefined {
  return mockGovernEntries.find((e) => e.id === id)
}

// 可见集计数口径与后端 taxonomy.py 一致：published/featured 且未软删
export function visibleEntryCount(predicate: (e: ConsoleEntry) => boolean): number {
  return mockGovernEntries.filter(
    (e) => !e.deleted && (e.status === 'published' || e.status === 'featured') && predicate(e),
  ).length
}

// ---------- 标签池：从条目 tags 聚合，usageCount 读取时实时重算 ----------
function buildTagPool(entries: ConsoleEntry[]): ConsoleTag[] {
  const names: string[] = []
  entries.forEach((e) => e.tags.forEach((name) => {
    if (!names.includes(name)) names.push(name)
  }))
  return names.map((name, index) => ({ id: index + 1, name, usageCount: 0 }))
}

export const mockGovernTags: ConsoleTag[] = buildTagPool(mockGovernEntries)

let tagSeq = mockGovernTags.length

export function tagUsageCount(name: string): number {
  return mockGovernEntries.filter((e) => !e.deleted && e.tags.includes(name)).length
}

export function createGovernTag(name: string): ConsoleTag {
  const tag: ConsoleTag = { id: ++tagSeq, name, usageCount: 0 }
  mockGovernTags.push(tag)
  return tag
}

// 标签改名：M2M 随主键保持，条目出口读的是 tag.name，因此同步改写各条目 tags 内的名字
export function renameGovernTag(tag: ConsoleTag, nextName: string): void {
  const oldName = tag.name
  tag.name = nextName
  mockGovernEntries.forEach((e) => {
    const at = e.tags.indexOf(oldName)
    if (at >= 0) e.tags[at] = nextName
  })
}

// ---------- 分类池：七大类 + 副标/排序/启停，父级默认空 ----------
export const mockGovernCategories: ConsoleCategory[] = mockCategories.map((c, index) => ({
  key: c.key,
  label: c.label,
  subtitle: categorySubtitles[c.key] ?? '',
  coverImageId: null,
  coverUrl: null,
  parentKey: null,
  sortOrder: index,
  isActive: true,
  entryCount: 0,
}))

export function toCategoryOut(category: ConsoleCategory): ConsoleCategory {
  return { ...category, entryCount: visibleEntryCount((e) => e.categoryKey === category.key) }
}

// ---------- 专题池：mock 世界暂无 EntryTopic 映射，计数恒 0，启停/排序可完整演示 ----------
export const mockGovernTopics: ConsoleTopic[] = [
  { key: 'canal', label: '运河商埠', sortOrder: 0, isActive: true, entryCount: 0 },
  { key: 'intangible', label: '非遗传习', sortOrder: 1, isActive: true, entryCount: 0 },
  { key: 'rural_memory', label: '乡村记忆', sortOrder: 2, isActive: false, entryCount: 0 },
]

export function toTopicOut(topic: ConsoleTopic): ConsoleTopic {
  return { ...topic }
}

// ---------- 关系边池：related 规则边由条目 relatedIds 派生，另置一条可删的人工 continuation 边 ----------
interface RelationSeed {
  id: number
  fromEntryId: number
  toEntryId: number
  relationType: string
  weight: number
}

function buildRelationSeeds(): RelationSeed[] {
  const seeds: RelationSeed[] = []
  let seq = 8000
  mockEntries.forEach((entry) => {
    entry.relatedIds.forEach((toId) => {
      seeds.push({ id: ++seq, fromEntryId: entry.id, toEntryId: toId, relationType: 'related', weight: 1 })
    })
  })
  // 人工边样板：济南油旋 → 德州扒鸡（continuation）
  seeds.push({ id: ++seq, fromEntryId: 3, toEntryId: 4, relationType: 'continuation', weight: 1 })
  return seeds
}

const relationSeeds = buildRelationSeeds()
let relationSeq = relationSeeds.at(-1)?.id ?? 8000

export const mockGovernRelations: ConsoleRelation[] = relationSeeds.map((s) => ({
  ...s,
  fromTitle: '',
  toTitle: '',
}))

export function toRelationOut(rel: ConsoleRelation): ConsoleRelation {
  const from = findGovernEntry(rel.fromEntryId)
  const to = findGovernEntry(rel.toEntryId)
  return {
    ...rel,
    fromTitle: from?.title ?? `#${rel.fromEntryId}`,
    toTitle: to?.title ?? `#${rel.toEntryId}`,
  }
}

export function addGovernRelation(payload: RelationCreate): ConsoleRelation {
  const rel: ConsoleRelation = {
    id: ++relationSeq,
    fromEntryId: payload.fromEntryId,
    fromTitle: '',
    toEntryId: payload.toEntryId,
    toTitle: '',
    relationType: payload.relationType,
    weight: payload.weight ?? 1,
  }
  mockGovernRelations.unshift(rel)
  return toRelationOut(rel)
}

// ---------- 策展评语池：后端仅开放 upsert 写端点，按 (entry, admin) 唯一 ----------
export const mockGovernReviews: ConsoleCurationReview[] = []

let reviewSeq = 8600

export function upsertGovernReview(entryId: number, payload: CurationReviewInput): ConsoleCurationReview {
  const existing = mockGovernReviews.find((r) => r.entryId === entryId && r.teacherId === MOCK_ADMIN_ID)
  if (existing) {
    existing.content = payload.content
    existing.rating = payload.rating ?? null
    existing.isPublished = payload.isPublished ?? true
    return existing
  }
  const review: ConsoleCurationReview = {
    id: ++reviewSeq,
    entryId,
    teacherId: MOCK_ADMIN_ID,
    teacherName: '平台管理员',
    content: payload.content,
    rating: payload.rating ?? null,
    isPublished: payload.isPublished ?? true,
    createdAt: isoNow(),
  }
  mockGovernReviews.unshift(review)
  return review
}

// ---------- 数字展览池：对齐后端两条【演示】种子展 ----------
export const mockGovernExhibitions: ConsoleExhibition[] = [
  {
    id: 1,
    title: '【演示】齐鲁乡土记忆主题展',
    description: '汇集岁时礼俗、故园记忆两大主线的学生研学成果，呈现齐鲁大地的乡土中国。',
    cover: null,
    curatorId: 9002,
    curatorName: '王明远',
    status: 'published',
    startedAt: '2026-09-01',
    endedAt: '2026-12-31',
    itemCount: 0,
    deleted: false,
    createdAt: isoNow(),
  },
  {
    id: 2,
    title: '【演示】运河商号数字再造展',
    description: '以临清、周村等运河商埠为对象，数字重建商号门面与经营场景。',
    cover: null,
    curatorId: 9003,
    curatorName: '沈知微',
    status: 'draft',
    startedAt: null,
    endedAt: null,
    itemCount: 0,
    deleted: false,
    createdAt: isoNow(),
  },
]

let exhibitionSeq = 2

export function nextExhibitionId(): number {
  return ++exhibitionSeq
}

function workById(id: number) {
  return mockWorks.find((w) => w.id === id)
}

function buildItem(id: number, exhibitionId: number, workId: number, sortOrder: number, note: string) {
  const work = workById(workId)
  return {
    id,
    exhibitionId,
    workId,
    workTitle: work?.title ?? `作品 #${workId}`,
    workType: work?.workType ?? 'image_text',
    authorName: work?.authorName ?? '—',
    sortOrder,
    note,
  } satisfies ConsoleExhibitionItem
}

export const mockGovernExhibitionItems: ConsoleExhibitionItem[] = [
  buildItem(8501, 1, 1, 0, '开场展项：花饽饽的礼俗谱系'),
  buildItem(8502, 1, 7, 1, ''),
  buildItem(8503, 1, 8, 2, ''),
  buildItem(8504, 2, 3, 0, ''),
]

let itemSeq = 8504

export function nextItemId(): number {
  return ++itemSeq
}

export function itemsOfExhibition(exhibitionId: number): ConsoleExhibitionItem[] {
  return mockGovernExhibitionItems
    .filter((i) => i.exhibitionId === exhibitionId)
    .sort((a, b) => a.sortOrder - b.sortOrder)
}

export function toExhibitionOut(exhibition: ConsoleExhibition): ConsoleExhibition {
  return { ...exhibition, itemCount: itemsOfExhibition(exhibition.id).length }
}

export function buildExhibitionItem(
  exhibitionId: number,
  workId: number,
  sortOrder: number,
  note: string,
): ConsoleExhibitionItem {
  return buildItem(nextItemId(), exhibitionId, workId, sortOrder, note)
}
