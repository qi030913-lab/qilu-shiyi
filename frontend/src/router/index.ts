import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'

// 阶段 1 仅含基础路由，完整业务路由随各视图在阶段 3 补齐
const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'home',
    component: () => import('@/views/HomeView.vue'),
    meta: { title: '齐鲁拾遗' },
  },
  {
    path: '/styleguide',
    name: 'styleguide',
    component: () => import('@/views/StyleGuideView.vue'),
    meta: { title: '设计系统 · 齐鲁拾遗' },
  },
  { path: '/:pathMatch(.*)*', redirect: '/' },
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
