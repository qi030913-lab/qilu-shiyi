// 共享导航配置：顶部导航与移动端底部 Tab 复用
export interface NavItem {
  key: string
  label: string
  path: string
}

// PC 顶部主导航（对齐原型 7 项）
export const mainNav: NavItem[] = [
  { key: 'home', label: '首页', path: '/' },
  { key: 'map', label: '文化地图', path: '/map' },
  { key: 'entries', label: '文化条目', path: '/entries' },
  { key: 'ai', label: 'AI助手', path: '/ai' },
  { key: 'works', label: '学生成果', path: '/works' },
  { key: 'workspace', label: '教师策展', path: '/workspace' },
  { key: 'about', label: '关于我们', path: '/about' },
]

// 移动端底部 5 Tab
export const mobileTabs: NavItem[] = [
  { key: 'home', label: '首页', path: '/' },
  { key: 'map', label: '地图', path: '/map' },
  { key: 'entries', label: '条目', path: '/entries' },
  { key: 'ai', label: 'AI助手', path: '/ai' },
  { key: 'account', label: '我的', path: '/account' },
]
