import { describe, expect, it } from 'vitest'
import {
  catsGridVars,
  heroImageSrc,
  quickNavItems,
  sectionOrderMap,
  stripGridVars,
  visibleOrdered,
} from '@/utils/layoutView'
import type { LayoutNavItem, LayoutSectionItem, LayoutTabItem } from '@/types'

// C5 前台动态化的纯函数规则：默认树经这些函数映射后必须等价于旧硬编码渲染。
describe('layoutView 装修树视图模型', () => {
  it('visibleOrdered 过滤隐藏项并按 sort 升序', () => {
    const items: LayoutTabItem[] = [
      { key: 'hot', label: '热门', visible: true, sort: 4 },
      { key: 'featured', label: '精选', visible: true, sort: 0 },
      { key: 'teacher', label: '策展', visible: false, sort: 1 },
      { key: 'latest', label: '最新', visible: true, sort: 2 },
    ]
    expect(visibleOrdered(items).map((t) => t.key)).toEqual(['featured', 'latest', 'hot'])
  })

  it('visibleOrdered 同 sort 时保持原数组次序（稳定排序）', () => {
    const items: LayoutTabItem[] = [
      { key: 'a', label: '甲', visible: true, sort: 1 },
      { key: 'b', label: '乙', visible: true, sort: 1 },
      { key: 'c', label: '丙', visible: true, sort: 0 },
    ]
    expect(visibleOrdered(items).map((t) => t.key)).toEqual(['c', 'a', 'b'])
  })

  it('sectionOrderMap 给出排序后序号，隐藏分区仍占号', () => {
    const sections: LayoutSectionItem[] = [
      { key: 'hero', visible: true, sort: 0 },
      { key: 'cats', visible: false, sort: 1 },
      { key: 'board', visible: true, sort: 3 },
      { key: 'strip', visible: true, sort: 2 },
    ]
    expect(sectionOrderMap(sections)).toEqual({
      hero: 0,
      cats: 1,
      board: 3,
      strip: 2,
    })
  })

  it('stripGridVars 输出五个断点的字符串 CSS 变量', () => {
    expect(stripGridVars({ base: 6, xl: 3, lg: 3, md: 2, sm: 1 })).toEqual({
      '--strip-cols': '6',
      '--strip-cols-xl': '3',
      '--strip-cols-lg': '3',
      '--strip-cols-md': '2',
      '--strip-cols-sm': '1',
    })
  })

  it('catsGridVars 输出 base/lg 两档 CSS 变量', () => {
    expect(catsGridVars({ base: 7, lg: 4 })).toEqual({
      '--cats-cols': '7',
      '--cats-cols-lg': '4',
    })
  })

  it('quickNavItems 先切片再过滤隐藏导航，替代写死的 mainNav.slice(1, 6)', () => {
    const main: LayoutNavItem[] = [
      { key: 'home', label: '首页', path: '/', visible: true, sort: 0 },
      { key: 'map', label: '地图', path: '/map', visible: true, sort: 1 },
      { key: 'entries', label: '条目', path: '/entries', visible: false, sort: 2 },
      { key: 'ai', label: 'AI', path: '/ai', visible: true, sort: 3 },
      { key: 'works', label: '成果', path: '/works', visible: true, sort: 4 },
      { key: 'workspace', label: '策展', path: '/workspace', visible: true, sort: 5 },
      { key: 'about', label: '关于', path: '/about', visible: true, sort: 6 },
    ]
    const quick = quickNavItems({ sliceStart: 1, sliceEnd: 6 }, main)
    // 切片命中 map/entries/ai/works/workspace，entries 被隐藏后缺席，其余保持 sort 序
    expect(quick.map((n) => n.key)).toEqual(['map', 'ai', 'works', 'workspace'])
  })

  it('heroImageSrc 在 imageUrl 为 null 时回退母版，有值时原样采用', () => {
    expect(heroImageSrc(null, '/assets/hero.webp')).toBe('/assets/hero.webp')
    expect(heroImageSrc('https://cdn.example.com/x.png', '/assets/hero.webp')).toBe(
      'https://cdn.example.com/x.png',
    )
  })
})
