// 七大分类的视觉映射：M1 无真实图片，用国风水墨渐变 + 题字字符做占位封面
// 阶段 4 导入真实素材后，条目 cover 优先走 media，未命中再回落本配置
export interface CategoryVisual {
  glyph: string // 封面题字（单字）
  gradient: string // CSS 线性渐变
  tagType: 'primary' | 'jade' | 'cinnabar' | 'ochre' | 'neutral'
}

export const categoryVisuals: Record<string, CategoryVisual> = {
  festival: {
    glyph: '礼',
    gradient: 'linear-gradient(135deg, #f4b8b1 0%, #dd5f52 55%, #a93226 100%)',
    tagType: 'cinnabar',
  },
  food: {
    glyph: '味',
    gradient: 'linear-gradient(135deg, #f2e2c8 0%, #d9b177 55%, #b98a48 100%)',
    tagType: 'ochre',
  },
  street: {
    glyph: '巷',
    gradient: 'linear-gradient(135deg, #adcbdf 0%, #4d88ae 55%, #1f557a 100%)',
    tagType: 'primary',
  },
  dialect: {
    glyph: '音',
    gradient: 'linear-gradient(135deg, #d6e5ef 0%, #7daac8 60%, #2f6d96 100%)',
    tagType: 'primary',
  },
  legend: {
    glyph: '信',
    gradient: 'linear-gradient(135deg, #a6d9cc 0%, #4aa694 55%, #2a6f62 100%)',
    tagType: 'jade',
  },
  memory: {
    glyph: '忆',
    gradient: 'linear-gradient(135deg, #eb8b80 0%, #c8402f 60%, #8c2a21 100%)',
    tagType: 'cinnabar',
  },
  innovation: {
    glyph: '创',
    gradient: 'linear-gradient(135deg, #74c0b0 0%, #358a7a 55%, #255a50 100%)',
    tagType: 'jade',
  },
}

const fallback: CategoryVisual = {
  glyph: '遗',
  gradient: 'linear-gradient(135deg, #adcbdf 0%, #2f6d96 100%)',
  tagType: 'neutral',
}

export function visualOf(categoryKey: string): CategoryVisual {
  return categoryVisuals[categoryKey] ?? fallback
}
