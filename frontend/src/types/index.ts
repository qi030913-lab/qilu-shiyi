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
}

export interface EntryDetail extends EntrySummary {
  content: string
  sourceDoc?: string
  authorName?: string
  school?: string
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
  status?: EntryStatus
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

export interface ApiError {
  code: string
  message: string
  detail?: unknown
}
