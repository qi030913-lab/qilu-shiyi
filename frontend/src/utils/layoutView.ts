// C5 装修树 → 前台视图模型的纯函数层：组件只做绑定，排序/显隐/切片规则集中在此并配单测。
// 所有函数均无副作用、不读 store，入参形态对齐 SiteLayoutTree 的各节点（见 types/index.ts）。
import type { LayoutGridCols, LayoutNavItem, LayoutSectionItem } from '@/types'

type SortableItem = { visible: boolean; sort: number }

// 显隐过滤 + sort 升序；同序保持原数组次序（稳定排序），防御后台返回乱序或同 sort 的树
export function visibleOrdered<T extends SortableItem>(items: T[]): T[] {
  return items
    .map((item, index) => ({ item, index }))
    .filter((entry) => entry.item.visible)
    .sort((a, b) => a.item.sort - b.item.sort || a.index - b.index)
    .map((entry) => entry.item)
}

// 分区序号映射：供 flex 父容器子项内联 order 使用（含被隐藏的 key，隐藏项同时挂 v-show）
export function sectionOrderMap(sections: LayoutSectionItem[]): Record<string, number> {
  const map: Record<string, number> = {}
  sections
    .map((section, index) => ({ section, index }))
    .sort((a, b) => a.section.sort - b.section.sort || a.index - b.index)
    .forEach(({ section }, ordinal) => {
      map[section.key] = ordinal
    })
  return map
}

// 条目条带网格：根节点一次性注入全部断点的 CSS 自定义属性，SCSS 用 var(--x, 默认值) 消费
export function stripGridVars(grid: Required<LayoutGridCols>): Record<string, string> {
  return {
    '--strip-cols': String(grid.base),
    '--strip-cols-xl': String(grid.xl),
    '--strip-cols-lg': String(grid.lg),
    '--strip-cols-md': String(grid.md),
    '--strip-cols-sm': String(grid.sm),
  }
}

// 分类卡网格：md 以下横滑模式留在 CSS，不进配置（与后端树契约一致，仅 base/lg 两档）
export function catsGridVars(grid: { base: number; lg: number }): Record<string, string> {
  return {
    '--cats-cols': String(grid.base),
    '--cats-cols-lg': String(grid.lg),
  }
}

// 页脚快速导航：先按 footerQuick 切片主导航，再遵循各项 visible 显隐
export function quickNavItems(
  quick: { sliceStart: number; sliceEnd: number },
  main: LayoutNavItem[],
): LayoutNavItem[] {
  return visibleOrdered(main.slice(quick.sliceStart, quick.sliceEnd))
}

// Hero 配图：imageUrl 为 null 时回退打包内的水墨母版，空串在编辑器侧已归一化为 null
export function heroImageSrc(imageUrl: string | null, fallback: string): string {
  return imageUrl ?? fallback
}
