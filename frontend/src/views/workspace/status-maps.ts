// 工作台状态口径统一收口：中文标签 + Element Plus tag 类型，与后端 choices 枚举一一对应
export type TagType = 'primary' | 'success' | 'info' | 'warning' | 'danger'

interface StatusMeta {
  label: string
  type: TagType
}

const meta = (label: string, type: TagType): StatusMeta => ({ label, type })

export const reviewStatusMap: Record<string, StatusMeta> = {
  pending: meta('待审核', 'warning'),
  approved: meta('已通过', 'success'),
  rejected: meta('已驳回', 'danger'),
  changes_requested: meta('退回修改', 'info'),
}

export const reviewTargetMap: Record<string, StatusMeta> = {
  entry: meta('文化条目', 'primary'),
  work: meta('学生作品', 'success'),
}

export const claimStatusMap: Record<string, StatusMeta> = {
  pending: meta('待审批', 'warning'),
  approved: meta('已通过', 'success'),
  rejected: meta('已驳回', 'danger'),
  closed: meta('已关闭', 'info'),
}

export const commentStatusMap: Record<string, StatusMeta> = {
  pending: meta('待审核', 'warning'),
  visible: meta('已展示', 'success'),
  hidden: meta('已隐藏', 'info'),
}

export const entryStatusMap: Record<string, StatusMeta> = {
  draft: meta('草稿', 'info'),
  pending: meta('待审核', 'warning'),
  published: meta('已发布', 'primary'),
  featured: meta('精选', 'danger'),
  rejected: meta('已驳回', 'danger'),
}

export const watchLevelMap: Record<string, StatusMeta> = {
  info: meta('观察', 'info'),
  warning: meta('预警', 'warning'),
  danger: meta('高危', 'danger'),
}

export const workTypeMap: Record<string, string> = {
  image_text: '图文',
  video: '视频',
  audio: '音频',
  interactive: '交互',
  ai: 'AI 创作',
}

export const notificationCategoryMap: Record<string, StatusMeta> = {
  review: meta('审核', 'primary'),
  claim: meta('认领', 'success'),
  comment: meta('评论', 'warning'),
  system: meta('系统', 'info'),
}

// 统一兜底：未知枚举也能渲染，不出现空白标签
export function statusOf(map: Record<string, StatusMeta>, key: string): StatusMeta {
  return map[key] ?? meta(key || '未知', 'info')
}

// ---- 纯展示辅助（对齐 teacher.css 视觉，不涉及业务口径） ----

// EP tag 类型 → 参考页 status-pill 配色类
export function pillClass(type: TagType): string {
  const map: Record<TagType, string> = {
    warning: 'status-review',
    success: 'status-published',
    primary: 'status-pick',
    danger: 'status-rejected',
    info: 'status-changes',
  }
  return map[type] ?? 'status-changes'
}

// 姓氏字牌底色统一走 utils/avatar（此处再导出，兼容工作台既有引用）
export { avatarTone } from '@/utils/avatar'
