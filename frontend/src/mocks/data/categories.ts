import type { Category } from '@/types'

// 七大文化分类（对齐原型导航与 docx 导入映射表，阶段 4 落库）
export const mockCategories: Category[] = [
  { key: 'festival', label: '岁时礼俗', count: 0 },
  { key: 'food', label: '老家味道', count: 0 },
  { key: 'street', label: '街头巷尾', count: 0 },
  { key: 'dialect', label: '齐鲁乡音', count: 0 },
  { key: 'legend', label: '信仰传说', count: 0 },
  { key: 'memory', label: '故园记忆', count: 0 },
  { key: 'innovation', label: '文化两创', count: 0 },
]

// 分类副标已迁移至 @/constants/labels（真实后端与 mock 通道共用同一份文案）
