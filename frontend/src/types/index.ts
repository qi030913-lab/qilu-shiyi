// 全局领域类型：与后端 Ninja schema 保持同名同构，联调期只做微调

export type UserRole = 'student' | 'teacher' | 'admin'

export interface User {
  id: number
  username: string
  displayName: string
  role: UserRole
  school?: string
  className?: string
  avatar?: string
}

export interface Region {
  adcode: number
  name: string
  level: 'province' | 'city' | 'district'
  parentAdcode?: number
  center: [number, number] // [lng, lat] WGS-84
  entryCount?: number
}

export interface Category {
  key: string
  label: string
  count: number
}

export type EntryStatus = 'draft' | 'pending' | 'published' | 'featured' | 'rejected'
export type GeoPrecision = 'point' | 'town' | 'district' | 'city'

export interface EntrySummary {
  id: number
  title: string
  categoryKey: string
  categoryLabel: string
  regionName: string
  adcode: number
  cover?: string
  summary: string
  tags: string[]
  status: EntryStatus
  viewCount: number
  likeCount: number
  favoriteCount: number
  updatedAt: string
  location: [number, number]
  geoPrecision: GeoPrecision
  authorName?: string
  school?: string
}

export interface EntryDetail extends EntrySummary {
  content: string
  sourceDoc?: string
  className?: string
  mediaList: EntryMedia[]
  relatedIds: number[]
}

export interface EntryMedia {
  id: number
  type: 'image' | 'video' | 'audio'
  url: string
  caption?: string
  isLowQuality?: boolean
}

export interface EntryListParams {
  page?: number
  pageSize?: number
  keyword?: string
  categoryKey?: string
  adcode?: number
  tag?: string
  // continuation 非条目状态，是“开放续写”筛选口径（mock 阶段映射已发布条目）
  status?: EntryStatus | 'continuation'
  order?: 'latest' | 'hot'
}

export interface PageResult<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
}

export interface Work {
  id: number
  title: string
  workType: 'image_text' | 'video' | 'audio' | 'interactive' | 'ai'
  authorName: string
  school: string
  cover?: string
  summary: string
  likeCount: number
  createdAt: string
  featured: boolean
}

export interface AiMessage {
  id: number
  role: 'user' | 'assistant'
  content: string
  citations?: AiCitation[]
  createdAt: string
}

export interface AiCitation {
  entryId: number
  title: string
  regionName: string
}

export interface CommentItem {
  id: number
  entryId: number
  author: string
  role: string
  date: string
  content: string
  likes: number
}

export interface PlatformStat {
  key: string
  label: string
  value: string
  sub: string
}

export interface NewsItem {
  id: number
  title: string
  date: string
  dot: string
}

export interface GrowthCurve {
  months: string[]
  students: number[]
  works: number[]
  views: number[]
}

export interface ChartSlice {
  name: string
  value: number
}

export interface RelationNetwork {
  center: { name: string }
  nodes: { name: string; value: string }[]
}

export interface SuggestedQuestion {
  group: string
  questions: string[]
}

export interface AiCapability {
  key: string
  title: string
  desc: string
  icon: string
}

export interface ApiError {
  code: string
  message: string
  detail?: unknown
}
