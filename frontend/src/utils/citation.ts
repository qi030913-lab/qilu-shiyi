import type { EntryDetail } from '@/types'

// 引用格式生成：GB/T 7714 与 APA 两种演示口径（阶段 5 可挪到后端统一出口）
export function gbCitation(entry: EntryDetail): string {
  const author = entry.authorName ?? '齐鲁拾遗研学社'
  const date = entry.updatedAt.slice(0, 10)
  return `${author}. ${entry.title}[EB/OL]. 齐鲁拾遗, ${date}. https://www.qilusyi.cn/item/${entry.id}`
}

export function apaCitation(entry: EntryDetail): string {
  const author = entry.authorName ?? 'Qilu Shiyi Studio'
  const date = entry.updatedAt.slice(0, 10)
  return `${author}. (${date}). ${entry.title} [Online]. 齐鲁拾遗. Retrieved from https://www.qilusyi.cn/item/${entry.id}`
}
