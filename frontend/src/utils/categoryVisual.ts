// 七大分类的视觉映射：封面照片（从原型稿提取）+ 国风水墨渐变回落 + 图标徽章配色
// 真实条目 cover 优先走 media；未命中时由 CategoryCover 按分类取图，同类目按 seed 轮换备用图。
import festivalImg from '@/assets/images/home/cat-festival.webp'
import festivalAlt from '@/assets/images/home/cat-festival-2.webp'
import foodImg from '@/assets/images/home/cat-food.webp'
import streetImg from '@/assets/images/home/cat-street.webp'
import dialectImg from '@/assets/images/home/cat-dialect.webp'
import dialectAlt from '@/assets/images/home/cat-dialect-2.webp'
import legendImg from '@/assets/images/home/cat-legend.webp'
import legendAlt from '@/assets/images/home/cat-legend-2.webp'
import memoryImg from '@/assets/images/home/cat-memory.webp'
import innovationImg from '@/assets/images/home/cat-innovation.webp'

export interface CategoryVisual {
  glyph: string // 封面题字（无图回落时用）
  gradient: string // CSS 线性渐变（图片加载前的底色 / 无图回落）
  tagType: 'primary' | 'jade' | 'cinnabar' | 'ochre' | 'neutral'
  images: string[] // 封面图池，[0] 为主图
  icon: string // InkIcon 名（分类卡圆形徽章）
  color: string // 分类主色（实心徽章底 + 标题字色，对齐静态高保真版 --cat-*）
  tint: { fg: string; bg: string } // 徽章前景/底色
}

export const categoryVisuals: Record<string, CategoryVisual> = {
  festival: {
    glyph: '礼',
    gradient: 'linear-gradient(135deg, #f4b8b1 0%, #dd5f52 55%, #a93226 100%)',
    tagType: 'cinnabar',
    images: [festivalImg, festivalAlt],
    icon: 'bell',
    tint: { fg: '#a93226', bg: '#fdf0ee' },
    color: '#c8402f',
  },
  food: {
    glyph: '味',
    gradient: 'linear-gradient(135deg, #f2e2c8 0%, #d9b177 55%, #b98a48 100%)',
    tagType: 'ochre',
    images: [foodImg],
    icon: 'home',
    tint: { fg: '#8f6733', bg: '#faf3e8' },
    color: '#b98a48',
  },
  street: {
    glyph: '巷',
    gradient: 'linear-gradient(135deg, #adcbdf 0%, #4d88ae 55%, #1f557a 100%)',
    tagType: 'primary',
    images: [streetImg],
    icon: 'mapPin',
    tint: { fg: '#1a4563', bg: '#eef4f8' },
    color: '#8f6733',
  },
  dialect: {
    glyph: '音',
    gradient: 'linear-gradient(135deg, #d6e5ef 0%, #7daac8 60%, #2f6d96 100%)',
    tagType: 'primary',
    images: [dialectImg, dialectAlt],
    icon: 'chat',
    tint: { fg: '#1f557a', bg: '#eef4f8' },
    color: '#2f6d96',
  },
  legend: {
    glyph: '信',
    gradient: 'linear-gradient(135deg, #a6d9cc 0%, #4aa694 55%, #2a6f62 100%)',
    tagType: 'jade',
    images: [legendImg, legendAlt],
    icon: 'seal',
    tint: { fg: '#255a50', bg: '#edf7f4' },
    color: '#358a7a',
  },
  memory: {
    glyph: '忆',
    gradient: 'linear-gradient(135deg, #eb8b80 0%, #c8402f 60%, #8c2a21 100%)',
    tagType: 'cinnabar',
    images: [memoryImg],
    icon: 'mountain',
    tint: { fg: '#a93226', bg: '#fdf0ee' },
    color: '#a93226',
  },
  innovation: {
    glyph: '创',
    gradient: 'linear-gradient(135deg, #74c0b0 0%, #358a7a 55%, #255a50 100%)',
    tagType: 'jade',
    images: [innovationImg],
    icon: 'spark',
    tint: { fg: '#2a6f62', bg: '#edf7f4' },
    color: '#7a5ca8',
  },
}

const fallback: CategoryVisual = {
  glyph: '遗',
  gradient: 'linear-gradient(135deg, #adcbdf 0%, #2f6d96 100%)',
  tagType: 'neutral',
  images: [],
  icon: 'book',
  tint: { fg: '#1f557a', bg: '#eef4f8' },
  color: '#2f6d96',
}

export function visualOf(categoryKey: string): CategoryVisual {
  return categoryVisuals[categoryKey] ?? fallback
}

/** 稳定字符串/数字哈希，供同类目多图按条目 id 轮换 */
export function pickVisualImage(categoryKey: string, seed?: number | string): string | undefined {
  const pool = visualOf(categoryKey).images
  if (!pool.length) return undefined
  if (seed === undefined || pool.length === 1) return pool[0]
  const h = String(seed).split('').reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0, 7)
  return pool[h % pool.length]
}
