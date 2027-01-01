// 全局领域类型：与后端 Ninja schema 保持同名同构，联调期只做微调

export type UserRole = 'student' | 'teacher' | 'admin'

export interface User {
  id: number
  username: string
  displayName: string
  role: UserRole
  school?: string
  college?: string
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
  subtitle?: string
  coverUrl?: string | null
  count: number
}

// 城市代表图标（地图点景）：GET /regions/landmarks 公开出参
export interface MapLandmark {
  adcode: number
  cityName: string
  name: string
  presetKey: string
  imageUrl: string | null
  showOnDesktop: boolean
  showOnMobile: boolean
  labelPosDesk: string
  labelPosMobile: string
  sortOrder: number
}

export type EntryStatus = 'draft' | 'pending' | 'approved' | 'published' | 'featured' | 'rejected'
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
  /** 是否存在已发布教师策展评语；为 false 时不请求 /review，避免 404 控制台噪音 */
  hasReview?: boolean
}

export interface EntryMedia {
  id: number
  type: 'image' | 'video' | 'audio'
  url: string
  caption?: string
  isLowQuality?: boolean
}

/** POST /media/uploads 返回：先上传拿 id，投稿时再按序挂载到条目 */
export interface UploadedMedia {
  id: number
  type: 'image' | 'video' | 'audio'
  url: string
  originalName: string
  mime: string
  sizeBytes: number
  width?: number | null
  height?: number | null
  isLowQuality: boolean
}

export interface EntryListParams {
  page?: number
  pageSize?: number
  keyword?: string
  categoryKey?: string
  adcode?: number
  // 乡镇/村粒度：行政区表只到区县，按条目原始地名描述（regionName）模糊匹配
  regionName?: string
  tag?: string
  // C5：首页专题 chip 走 taxonomy.Topic 的 key（yellow_river/grand_canal/red），后端按 EntryTopic M2M 过滤
  topicKey?: string
  // continuation 非条目状态，是“开放续写”筛选口径，映射全部公开可见条目（published + featured）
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
  status: EntryStatus
  // 沉淀机制：作品被教师"添加到条目"后的转化条目 id
  entryId?: number | null
  // 挂接条目的收录状态：approved=待收录（不进条目库），published/featured=已收录上线
  entryStatus?: string | null
}

// 作品详情：列表字段 + 正文/课程来源/图集/浏览数
export interface WorkDetail extends Work {
  content: string
  sourceCourse: string
  className: string
  viewCount: number
  media: string[]
  entryTitle?: string | null
  entryStatus?: string | null
}

export interface AiMessage {
  id: number
  role: 'user' | 'assistant'
  content: string
  citations?: AiCitation[]
  createdAt: string
  feedback?: '' | 'up' | 'down'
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
  userId?: number | null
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
  // C4：公告并入动态流时的判别字段，派生动态不带此键（后端序列化为 null）
  type?: string | null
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

// ---------- AI 会话持久化（阶段 6，对齐 ai Ninja schema） ----------
export interface AiMessageResult {
  message: AiMessage
  // 匿名提问为 null；登录用户首问后服务端落库的会话 id，续写时回传
  conversationId: number | null
  // mock = 本地关键词应答；llm = OpenAI 兼容真实模型（二期切 env）
  mode: 'mock' | 'llm' | string
}

export interface AiConversation {
  id: number
  title: string
  messageCount: number
  createdAt: string
  updatedAt: string
}

export interface AiConversationDetail extends AiConversation {
  messages: AiMessage[]
}

// ---------- 个人中心与通知（阶段 6，对齐 accounts Ninja schema） ----------
export type NotificationCategory = 'review' | 'claim' | 'comment' | 'system'

export interface NotificationItem {
  id: number
  category: NotificationCategory | string
  title: string
  content: string
  link: string
  isRead: boolean
  createdAt: string
}

export type MyCommentStatus = 'pending' | 'visible' | 'hidden' | string

export interface MyComment {
  id: number
  entryId: number
  entryTitle: string
  type: string
  content: string
  status: MyCommentStatus
  createdAt: string
}

export interface MeStats {
  favorites: number
  submissions: number
  works: number
  comments: number
  claims: number
  unreadNotifications: number
}

// ---------- 教师工作台（阶段 6，对齐 workspace Ninja schema） ----------
export interface DashboardSummary {
  pendingReviews: number
  pendingClaims: number
  pendingComments: number
  students: number
  classes: number
  visibleEntries: number
  visibleWorks: number
}

export type ReviewTargetType = 'entry' | 'work'
export type ReviewTaskStatus = 'pending' | 'approved' | 'rejected' | 'changes_requested'

export interface ReviewTask {
  id: number
  targetType: ReviewTargetType | string
  targetId: number
  targetTitle: string
  targetSummary: string
  targetStatus: string
  submittedByName: string
  reason: string
  status: ReviewTaskStatus | string
  createdAt: string
  handledAt: string | null
}

export interface ReviewLog {
  id: number
  action: string
  comment: string
  reviewerName: string
  createdAt: string
}

export interface ReviewTaskDetail extends ReviewTask {
  logs: ReviewLog[]
}

export interface BatchResult {
  processed: number
  skipped: number[]
}

export interface FeatureResult {
  id: number
  featured: boolean
  status: string
}

export interface ClaimModeration {
  id: number
  entryId: number
  entryTitle: string
  claimantName: string
  reason: string
  status: string
  createdAt: string
  handledAt: string | null
}

export interface ModerationComment {
  id: number
  entryId: number
  entryTitle: string
  authorName: string
  type: string
  content: string
  status: string
  createdAt: string
}

// ---------- 教学看板 7 图 ----------
export interface UsagePoint {
  date: string
  activeUsers: number
  views: number
  asks: number
  searches: number
}

export interface WordTerm {
  name: string
  value: number
}

export interface DifficultTopic {
  topic: string
  heat: number
}

export interface ClassInfo {
  id: number
  name: string
  school: string
  teacherName: string
  studentCount: number
  inviteCode?: string
}

// 学生凭邀请码入班后的归属信息（POST /workspace/classes/join、GET /workspace/classes/mine）
export interface MyClass {
  id: number
  name: string
  school: string
  teacherName: string
  studentCount: number
  joinedAt: string
}

// 教师建班 / 重置邀请码返回
export interface ClassCreated {
  id: number
  name: string
  school: string
  inviteCode: string
  createdAt: string
}

export interface StudentBrief {
  id: number
  username: string
  displayName: string
  className: string
  eventCount: number
  workCount: number
}

export type WatchLevel = 'info' | 'warning' | 'danger'

export interface WatchlistItem {
  id: number
  studentId: number
  studentName: string
  className: string
  level: WatchLevel | string
  reason: string
  isResolved: boolean
  createdAt: string
}

export interface LearningProfile {
  studentId: number
  studentName: string
  source: 'snapshot' | 'events' | string
  viewRatio: number
  askRatio: number
  submitRatio: number
  interactRatio: number
  totalEvents: number
}

export interface ApiError {
  code: string
  message: string
  detail?: unknown
}

// ---------- 管理控制台（/console，AdminAuth 仅管理员） ----------
export interface ConsoleSummary {
  users: number
  students: number
  teachers: number
  admins: number
  entries: number
  works: number
  pendingReviews: number
  pendingClaims: number
  pendingComments: number
  auditLogs7d: number
}

// 控制台用户行：比前台 User 多 isActive/isSynthetic/createdAt 管理字段
export interface ConsoleUser {
  id: number
  username: string
  displayName: string
  role: UserRole
  school?: string | null
  className?: string | null
  avatar?: string | null
  isActive: boolean
  isSynthetic: boolean
  createdAt?: string | null
}

export interface ConsoleUserCreate {
  username: string
  password: string
  displayName?: string
  role: UserRole
  school?: string
  className?: string
}

// PATCH 全字段可选，未传字段后端不动
export interface ConsoleUserUpdate {
  displayName?: string
  role?: UserRole
  school?: string
  className?: string
  isActive?: boolean
}

export interface AuditLog {
  id: number
  actorId: number | null
  actorName: string | null
  action: string
  targetType: string
  targetId: string
  detail: Record<string, unknown>
  ip?: string | null
  createdAt?: string | null
}

// ---------- C3：内容治理（/console，与后端 apps/console schema 同构） ----------

// 控制台条目行：不过滤状态，含 draft/pending/rejected 与软删标记、正文全文
export interface ConsoleEntry {
  id: number
  title: string
  categoryKey: string
  categoryLabel: string
  regionName: string
  adcode: number
  summary: string
  content: string
  tags: string[]
  status: EntryStatus
  cover?: string | null
  authorName?: string | null
  school?: string | null
  viewCount: number
  likeCount: number
  commentCount: number
  isSynthetic: boolean
  deleted: boolean
  updatedAt: string
  createdAt: string
}

// 管理员直编：全字段可选；tags 全量替换，mediaIds 追加挂载
export interface ConsoleEntryUpdate {
  title?: string
  summary?: string
  content?: string
  categoryKey?: string
  tags?: string[]
  mediaIds?: number[]
}

export interface CurationReviewInput {
  content: string
  rating?: number | null
  isPublished?: boolean
}

export interface ConsoleCurationReview {
  id: number
  entryId: number
  teacherId: number | null
  teacherName: string
  content: string
  rating: number | null
  isPublished: boolean
  createdAt?: string | null
}

export interface ConsoleRelation {
  id: number
  fromEntryId: number
  fromTitle: string
  toEntryId: number
  toTitle: string
  relationType: string
  weight: number
}

export interface RelationCreate {
  fromEntryId: number
  toEntryId: number
  relationType: string
  weight?: number
}

export interface ConsoleCategory {
  key: string
  label: string
  subtitle: string
  coverImageId: number | null
  coverUrl: string | null
  parentKey: string | null
  sortOrder: number
  isActive: boolean
  entryCount: number
}

export interface CategoryCreate {
  key: string
  label: string
  subtitle?: string
  parentKey?: string | null
  sortOrder?: number
}

export interface CategoryUpdate {
  label?: string
  subtitle?: string
  coverImageId?: number | null
  parentKey?: string | null
  sortOrder?: number
  isActive?: boolean
}

// ---------- 地图组件运营（城市代表图标） ----------
export interface ConsoleMapLandmark extends MapLandmark {
  id: number
  imageId: number | null
  isActive: boolean
  updatedAt: string | null
}

export interface MapLandmarkCreate {
  adcode: number
  name: string
  presetKey?: string
  imageId?: number | null
  showOnDesktop?: boolean
  showOnMobile?: boolean
  labelPosDesk?: string
  labelPosMobile?: string
  sortOrder?: number
  isActive?: boolean
}

// 城市 adcode 创建后不可改，更新入参不再携带
export type MapLandmarkUpdate = Partial<Omit<MapLandmarkCreate, 'adcode'>>

export interface ConsoleTag {
  id: number
  name: string
  usageCount: number
}

export interface TagCreate {
  name: string
}

export interface TagUpdate {
  name: string
}

export interface ConsoleTopic {
  key: string
  label: string
  sortOrder: number
  isActive: boolean
  entryCount: number
}

export interface TopicCreate {
  key: string
  label: string
  sortOrder?: number
}

export interface TopicUpdate {
  label?: string
  sortOrder?: number
  isActive?: boolean
}

export type ExhibitionStatus = 'draft' | 'published' | 'archived'

export interface ConsoleExhibition {
  id: number
  title: string
  description: string
  cover?: string | null
  curatorId: number | null
  curatorName: string | null
  status: ExhibitionStatus
  startedAt: string | null
  endedAt: string | null
  itemCount: number
  deleted: boolean
  createdAt?: string | null
}

export interface ExhibitionCreate {
  title: string
  description?: string
  coverMediaId?: number | null
  curatorId?: number | null
  status?: ExhibitionStatus
  startedAt?: string | null
  endedAt?: string | null
}

export interface ExhibitionUpdate extends Partial<ExhibitionCreate> {}

export interface ConsoleExhibitionItem {
  id: number
  exhibitionId: number
  workId: number
  workTitle: string
  workType: string
  authorName: string
  sortOrder: number
  note: string
}

export interface ExhibitionItemCreate {
  workId: number
  sortOrder?: number
  note?: string
}

export interface ExhibitionItemUpdate {
  sortOrder?: number
  note?: string
}

// 控制台写操作通用应答（DELETE 等无实体返回的端点）
export interface ConsoleOkResult {
  message: string
  code: string
}

// ---------- C4：站点运营（公告 / AI 运营内容，与后端 siteops schema 同构） ----------
export type AnnouncementStatus = 'draft' | 'published'
export type AiContentKey = 'suggested_questions' | 'capabilities'
export type HomeBackgroundPreset =
  | 'blue_sea'
  | 'deep_jade'
  | 'indigo_gongbi'
  | 'blue_dawn'
  | 'mist_peaks'
  | 'ink_river'
  | 'plain_paper'
  | 'custom'

export interface PublicHomeBackground {
  presetKey: HomeBackgroundPreset
  imageUrl: string | null
}

export interface ConsoleHomeBackground extends PublicHomeBackground {
  imageId: number | null
  updatedByName: string | null
  updatedAt: string | null
}

export interface HomeBackgroundUpdate {
  presetKey?: HomeBackgroundPreset
  imageId?: number | null
}

// 控制台公告行：含草稿与定时上下线字段
export interface Announcement {
  id: number
  title: string
  content: string
  status: AnnouncementStatus | string
  isPinned: boolean
  publishAt: string | null
  expireAt: string | null
  authorId: number | null
  authorName: string | null
  createdAt: string | null
  updatedAt: string | null
}

export interface AnnouncementCreate {
  title: string
  content: string
  status?: AnnouncementStatus | string
  isPinned?: boolean
  publishAt?: string | null
  expireAt?: string | null
}

// PATCH 全字段可选；显式传 null 清空 publishAt/expireAt
export interface AnnouncementUpdate {
  title?: string
  content?: string
  status?: AnnouncementStatus | string
  isPinned?: boolean
  publishAt?: string | null
  expireAt?: string | null
}

// 公开公告子集：草稿/未生效/已过期在服务层过滤，不暴露状态与作者字段
export interface PublicAnnouncement {
  id: number
  title: string
  content: string
  isPinned: boolean
  publishAt: string | null
  createdAt: string | null
}

// payload 为异构 JSON（推荐提问分组 / 能力卡），视图按 key 收窄后编辑
export interface AiContentSetting {
  key: AiContentKey | string
  payload: unknown[]
  updatedByName: string | null
  updatedAt: string | null
}

export interface AiContentUpdate {
  payload: unknown[]
}

// ---------- C5：站点装修（SiteLayout 双 JSON 树，与后端 siteops schema 同构） ----------
// 导航/分区/Tab 的 key 是前后端硬契约（switchTab 分支、移动 Tab 图标表、CSS 选择器均按键分支），
// 编辑器只允许改 label/visible/sort 与白名单内叶子值；path 为固定路由契约，只读展示禁止改写。
export interface LayoutNavItem {
  key: string
  label: string
  path: string
  visible: boolean
  sort: number
}

// 首页分区契约只有 key/visible/sort（无 label，展示名由编辑器常量映射）
export interface LayoutSectionItem {
  key: string
  visible: boolean
  sort: number
}

export interface LayoutTabItem {
  key: string
  label: string
  visible: boolean
  sort: number
}

// 筛选 chip 契约只有 key/label：顺序即展示顺序，显隐与增删不在一期范围
export interface LayoutChipItem {
  key: string
  label: string
}

export interface LayoutGridCols {
  base: number
  xl?: number
  lg?: number
  md?: number
  sm?: number
}

export interface LayoutFooterLink {
  label: string
  path: string
}

export interface LayoutFooterGroup {
  title: string
  links: LayoutFooterLink[]
}

export interface SiteLayoutTree {
  branding: {
    siteName: string
    brandSub: string
    hero: {
      poem: string[]
      title: string
      sealText: string
      slogan: string
      sub: string
      imageUrl: string | null
    }
    globalAnnouncement: string
    footer: {
      name: string
      slogan: string
      desc: string
      copyright: string
      icpText: string
      icpNumber: string
    }
  }
  nav: {
    main: LayoutNavItem[]
    mobile: LayoutNavItem[]
    footerQuick: { source: 'main'; sliceStart: number; sliceEnd: number }
    footerGroups: LayoutFooterGroup[]
  }
  home: {
    sections: LayoutSectionItem[]
    cats: { grid: { base: number; lg: number } }
    board: { blocks: { filter: boolean; map: boolean; rail: boolean } }
    strip: {
      pageSize: number
      tabs: LayoutTabItem[]
      grid: Required<LayoutGridCols>
    }
    filterPanel: {
      statusChips: LayoutChipItem[]
      topicChips: LayoutChipItem[]
      sourceChips: LayoutChipItem[]
    }
    rail: { statsTitle: string; statsSub: string; newsTitle: string }
    aiBanner: {
      visible: boolean
      title: string
      desc: string
      buttonText: string
      link: string
    }
  }
}

// GET /console/site-layout 的双树 + 乐观锁版本号 + 修改人元数据
export interface SiteLayoutConsole {
  draft: SiteLayoutTree
  published: SiteLayoutTree
  version: number
  draftUpdatedAt: string | null
  draftUpdatedByName: string | null
  publishedAt: string | null
  publishedByName: string | null
}
