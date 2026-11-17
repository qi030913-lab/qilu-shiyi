// C5 站点装修默认树：与后端 apps/siteops/services.py 的 _default_tree() 逐项同值，
// 是前端侧唯一常量源——store 首载失败的整体回落、mock 内存池播种、单测基线都引用这里。
// 导航 label/path 复用 router/nav.ts（C5 前的唯一导航常量源），仅补 visible/sort 两字段。
import { mainNav, mobileTabs, type NavItem } from '@/router/nav'
import type {
  LayoutNavItem,
  LayoutSectionItem,
  LayoutTabItem,
  SiteLayoutTree,
} from '@/types'

// 与后端 services 白名单常量同值；编辑器据此渲染只读 key、禁止发明新 key
export const PAGE_SIZE_MIN = 1
export const PAGE_SIZE_MAX = 24
export const GRID_COL_MIN = 1
export const GRID_COL_MAX = 12

export const SECTION_KEY_LABELS: Record<string, string> = {
  hero: 'Hero 主视觉',
  cats: '分类导览',
  board: '数据看板',
  strip: '条目条带',
  aiBanner: 'AI 横幅',
}

export const BOARD_BLOCK_LABELS: Record<string, string> = {
  filter: '筛选面板',
  map: '水墨地图',
  rail: '侧栏（数据 + 动态）',
}

export const STRIP_GRID_BREAKPOINTS: Array<{ key: 'base' | 'xl' | 'lg' | 'md' | 'sm'; label: string }> = [
  { key: 'base', label: '基础列数' },
  { key: 'xl', label: 'xl 超宽屏' },
  { key: 'lg', label: 'lg 桌面' },
  { key: 'md', label: 'md 平板' },
  { key: 'sm', label: 'sm 手机横屏' },
]

export const CATS_GRID_BREAKPOINTS: Array<{ key: 'base' | 'lg'; label: string }> = [
  { key: 'base', label: '基础列数' },
  { key: 'lg', label: 'lg 桌面列数' },
]

function navItem(item: NavItem, sort: number): LayoutNavItem {
  return { key: item.key, label: item.label, path: item.path, visible: true, sort }
}

function sectionItem(key: string, sort: number): LayoutSectionItem {
  return { key, visible: true, sort }
}

function tabItem(key: string, label: string, sort: number): LayoutTabItem {
  return { key, label, visible: true, sort }
}

function buildDefaultLayout(): SiteLayoutTree {
  return {
    branding: {
      siteName: '齐鲁拾遗',
      brandSub: '齐鲁乡土活态文化数字中枢',
      hero: {
        poem: ['从山到海', '从历史到生活', '这里是齐鲁', '也是我们的家乡'],
        title: '齐鲁拾遗',
        sealText: '拾遗',
        slogan: '让民间的声音，被看见 · 让齐鲁的故事，被续写',
        sub: '—— 人工智能 + 在地化 + 共建式 · 齐鲁乡土活态文化数字中枢 ——',
        imageUrl: null,
      },
      globalAnnouncement: '',
      footer: {
        name: '齐鲁拾遗',
        slogan: '拾齐鲁乡野遗珍，续乡土文化薪火',
        desc: '面向中小学乡土文化教育的活态文化数字中枢，支持师生共创条目、地图探索与 AI 研学问答。',
        copyright: '© 2026 齐鲁拾遗 · 教学演示项目',
        icpText: '本项目为本地演示环境，公网部署与备案信息二期补充',
        icpNumber: '',
      },
    },
    nav: {
      main: mainNav.map((item, index) => navItem(item, index)),
      mobile: mobileTabs.map((item, index) => navItem(item, index)),
      // 替代 AppFooter 写死的 mainNav.slice(1, 6)
      footerQuick: { source: 'main', sliceStart: 1, sliceEnd: 6 },
      footerGroups: [
        {
          title: '内容分类',
          links: [
            { label: '老家味道', path: '/entries?categoryKey=food' },
            { label: '街头巷尾', path: '/entries?categoryKey=street' },
            { label: '齐鲁乡音', path: '/entries?categoryKey=dialect' },
            { label: '信仰传说', path: '/entries?categoryKey=legend' },
          ],
        },
        {
          title: '参与共建',
          links: [
            { label: '条目投稿', path: '/submit' },
            { label: '素材认领', path: '/claims' },
            { label: '学生成果展', path: '/works' },
            { label: '教师策展', path: '/workspace' },
          ],
        },
        {
          title: '关于平台',
          links: [
            { label: '关于我们', path: '/about' },
            { label: '使用帮助', path: '/about#help' },
            { label: '内容规范', path: '/about#rules' },
            { label: '联系我们', path: '/about#contact' },
          ],
        },
      ],
    },
    home: {
      sections: [
        sectionItem('hero', 0),
        sectionItem('cats', 1),
        sectionItem('board', 2),
        sectionItem('strip', 3),
        sectionItem('aiBanner', 4),
      ],
      cats: { grid: { base: 7, lg: 4 } },
      board: { blocks: { filter: true, map: true, rail: true } },
      strip: {
        pageSize: 6,
        tabs: [
          tabItem('featured', '精选条目', 0),
          tabItem('latest', '最新发布', 1),
          tabItem('works', '学生佳作', 2),
          tabItem('teacher', '教师策展', 3),
          tabItem('hot', '热门推荐', 4),
        ],
        grid: { base: 6, xl: 3, lg: 3, md: 2, sm: 1 },
      },
      filterPanel: {
        statusChips: [
          { key: 'all', label: '全部' },
          { key: 'published', label: '发布' },
          { key: 'featured', label: '精选' },
          { key: 'continuation', label: '续写' },
        ],
        // key 对齐 taxonomy.Topic 表（seed_taxonomy 三专题），前台改传 topicKey
        topicChips: [
          { key: 'yellow_river', label: '黄河文化' },
          { key: 'grand_canal', label: '运河文化' },
          { key: 'red', label: '红色文化' },
        ],
        // 一期展示型：后端 list_entries 不接收 source 过滤，key 仅承载选中态
        sourceChips: [
          { key: 'course', label: '课程' },
          { key: 'academy', label: '书院' },
          { key: 'society', label: '社会' },
        ],
      },
      rail: { statsTitle: '平台数据', statsSub: '共建 · 共享 · 共成长', newsTitle: '最新动态' },
      aiBanner: {
        visible: true,
        title: 'AI 让家乡故事会说话',
        desc: '对话齐鲁文化，开启你的探索之旅',
        buttonText: '立即体验',
        link: '/ai',
      },
    },
  }
}

// 每次返回全新深拷贝，调用方可以自由改写（mock 播种、store 回落、单测断言）
export function cloneDefaultLayout(): SiteLayoutTree {
  return structuredClone(buildDefaultLayout())
}
