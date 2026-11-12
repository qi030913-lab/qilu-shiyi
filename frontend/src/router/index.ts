import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'

// 公开布局嵌套：头部/页脚/移动底栏由 DefaultLayout 统一承载
const routes: RouteRecordRaw[] = [
  {
    path: '/',
    component: () => import('@/components/layout/DefaultLayout.vue'),
    children: [
      {
        path: '',
        name: 'home',
        component: () => import('@/views/HomeView.vue'),
        meta: { title: '齐鲁拾遗 · 齐鲁乡土活态文化数字中枢' },
      },
      {
        path: 'styleguide',
        name: 'styleguide',
        component: () => import('@/views/StyleGuideView.vue'),
        meta: { title: '设计系统 · 齐鲁拾遗' },
      },
      {
        path: 'map',
        name: 'map',
        component: () => import('@/views/MapView.vue'),
        meta: { title: '文化地图 · 齐鲁拾遗' },
      },
      {
        path: 'entries',
        name: 'entries',
        component: () => import('@/views/PlaceholderView.vue'),
        props: { title: '文化条目' },
        meta: { title: '文化条目 · 齐鲁拾遗' },
      },
      {
        path: 'entries/:id',
        name: 'entry-detail',
        component: () => import('@/views/PlaceholderView.vue'),
        props: { title: '条目详情' },
        meta: { title: '条目详情 · 齐鲁拾遗' },
      },
      {
        path: 'search',
        name: 'search',
        component: () => import('@/views/PlaceholderView.vue'),
        props: { title: '搜索结果' },
        meta: { title: '搜索 · 齐鲁拾遗' },
      },
      {
        path: 'ai',
        name: 'ai',
        component: () => import('@/views/PlaceholderView.vue'),
        props: { title: 'AI 研学助手', hint: 'M1 为模拟回复引擎，正式版按 OpenAI 兼容协议接入。' },
        meta: { title: 'AI 助手 · 齐鲁拾遗' },
      },
      {
        path: 'works',
        name: 'works',
        component: () => import('@/views/PlaceholderView.vue'),
        props: { title: '学生成果' },
        meta: { title: '学生成果 · 齐鲁拾遗' },
      },
      {
        path: 'workspace',
        name: 'workspace',
        component: () => import('@/views/PlaceholderView.vue'),
        props: { title: '教师策展工作台', hint: '工作台在阶段 6 基于 Element Plus 独立布局交付。' },
        meta: { title: '教师策展 · 齐鲁拾遗' },
      },
      {
        path: 'about',
        name: 'about',
        component: () => import('@/views/PlaceholderView.vue'),
        props: { title: '关于我们' },
        meta: { title: '关于我们 · 齐鲁拾遗' },
      },
      {
        path: 'submit',
        name: 'submit',
        component: () => import('@/views/PlaceholderView.vue'),
        props: { title: '条目投稿' },
        meta: { title: '条目投稿 · 齐鲁拾遗' },
      },
      {
        path: 'claims',
        name: 'claims',
        component: () => import('@/views/PlaceholderView.vue'),
        props: { title: '素材认领' },
        meta: { title: '素材认领 · 齐鲁拾遗' },
      },
      {
        path: 'login',
        name: 'login',
        component: () => import('@/views/PlaceholderView.vue'),
        props: { title: '登录' },
        meta: { title: '登录 · 齐鲁拾遗' },
      },
      {
        path: 'register',
        name: 'register',
        component: () => import('@/views/PlaceholderView.vue'),
        props: { title: '注册' },
        meta: { title: '注册 · 齐鲁拾遗' },
      },
      {
        path: 'account',
        name: 'account',
        component: () => import('@/views/PlaceholderView.vue'),
        props: { title: '个人中心' },
        meta: { title: '个人中心 · 齐鲁拾遗' },
      },
      { path: ':pathMatch(.*)*', redirect: '/' },
    ],
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior() {
    return { top: 0 }
  },
})

router.afterEach((to) => {
  document.title = (to.meta.title as string) ?? '齐鲁拾遗'
})

export default router
