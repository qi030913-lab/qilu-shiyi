import {
  createRouter,
  createWebHistory,
  type RouteLocationNormalized,
  type RouteRecordRaw,
} from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useCommonStore } from '@/stores/common'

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
        component: () => import('@/views/EntriesListView.vue'),
        meta: { title: '文化条目 · 齐鲁拾遗' },
      },
      {
        path: 'entries/:id',
        name: 'entry-detail',
        component: () => import('@/views/EntryDetailView.vue'),
        meta: { title: '条目详情 · 齐鲁拾遗' },
      },
      {
        path: 'search',
        name: 'search',
        component: () => import('@/views/SearchView.vue'),
        meta: { title: '搜索 · 齐鲁拾遗' },
      },
      {
        path: 'ai',
        name: 'ai',
        component: () => import('@/views/AiView.vue'),
        meta: { title: 'AI 助手 · 齐鲁拾遗' },
      },
      {
        path: 'works',
        name: 'works',
        component: () => import('@/views/WorksView.vue'),
        meta: { title: '学生成果 · 齐鲁拾遗' },
      },
      {
        path: 'works/:id',
        name: 'work-detail',
        component: () => import('@/views/WorkDetailView.vue'),
        meta: { title: '作品详情 · 齐鲁拾遗' },
      },
      {
        path: 'about',
        name: 'about',
        component: () => import('@/views/AboutView.vue'),
        meta: { title: '关于我们 · 齐鲁拾遗' },
      },
      {
        path: 'submit',
        name: 'submit',
        component: () => import('@/views/SubmitView.vue'),
        meta: { title: '条目投稿 · 齐鲁拾遗' },
      },
      {
        path: 'claims',
        name: 'claims',
        component: () => import('@/views/ClaimsView.vue'),
        meta: { title: '素材认领 · 齐鲁拾遗' },
      },
      {
        path: 'login',
        name: 'login',
        component: () => import('@/views/LoginView.vue'),
        meta: { title: '登录 · 齐鲁拾遗' },
      },
      {
        path: 'register',
        name: 'register',
        component: () => import('@/views/RegisterView.vue'),
        meta: { title: '注册 · 齐鲁拾遗' },
      },
      {
        path: 'account',
        name: 'account',
        component: () => import('@/views/AccountView.vue'),
        meta: { title: '个人中心 · 齐鲁拾遗' },
      },
      {
        path: '403',
        name: 'forbidden',
        component: () => import('@/views/error/ForbiddenView.vue'),
        meta: { title: '无权访问 · 齐鲁拾遗' },
      },
      {
        path: ':pathMatch(.*)*',
        name: 'not-found',
        component: () => import('@/views/NotFoundView.vue'),
        meta: { title: '页面未找到 · 齐鲁拾遗' },
      },
    ],
  },
  // 学生工作台：外壳与教师工作台同构（顶栏 + Hero + 侧栏 shell），整树登录守卫
  {
    path: '/studio',
    component: () => import('@/components/layout/StudentStudioLayout.vue'),
    meta: { requiresAuth: true },
    children: [
      {
        path: '',
        name: 'studio',
        component: () => import('@/views/StudentStudioView.vue'),
        meta: { title: '学生工作台 · 齐鲁拾遗' },
      },
      {
        path: 'publish',
        name: 'studio-publish',
        component: () => import('@/views/StudentStudioPublishView.vue'),
        meta: { title: '发布作品 · 齐鲁拾遗' },
      },
      {
        path: 'works',
        name: 'studio-works',
        component: () => import('@/views/StudentStudioWorksView.vue'),
        meta: { title: '我的作品 · 齐鲁拾遗' },
      },
      {
        path: 'class',
        name: 'studio-class',
        component: () => import('@/views/StudentStudioClassView.vue'),
        meta: { title: '我的班级 · 齐鲁拾遗' },
      },
      {
        path: 'account',
        name: 'studio-account',
        component: () => import('@/views/AccountView.vue'),
        meta: { title: '个人中心 · 齐鲁拾遗' },
      },
    ],
  },
  // 教师工作台：独立布局（不挂 DefaultLayout 的头部/页脚/移动底栏），整树教师守卫
  {
    path: '/workspace',
    component: () => import('@/components/layout/WorkspaceLayout.vue'),
    meta: { requiresTeacher: true },
    children: [
      { path: '', redirect: '/workspace/dashboard' },
      {
        path: 'dashboard',
        name: 'workspace-dashboard',
        component: () => import('@/views/workspace/DashboardView.vue'),
        meta: { title: '工作台首页 · 齐鲁拾遗' },
      },
      {
        path: 'curation',
        name: 'workspace-curation',
        component: () => import('@/views/workspace/CurationView.vue'),
        meta: { title: '策展审核 · 齐鲁拾遗' },
      },
      {
        path: 'teaching-data',
        name: 'workspace-teaching-data',
        component: () => import('@/views/workspace/TeachingDataView.vue'),
        meta: { title: '教学数据 · 齐鲁拾遗' },
      },
      {
        path: 'classes',
        name: 'workspace-classes',
        component: () => import('@/views/workspace/ClassesView.vue'),
        meta: { title: '班级管理 · 齐鲁拾遗' },
      },
      {
        path: 'works',
        name: 'workspace-works',
        component: () => import('@/views/workspace/WorksManageView.vue'),
        meta: { title: '作品管理 · 齐鲁拾遗' },
      },
      {
        path: 'entries',
        name: 'workspace-entries',
        component: () => import('@/views/workspace/EntriesManageView.vue'),
        meta: { title: '条目管理 · 齐鲁拾遗' },
      },
      {
        path: 'lesson-resources',
        name: 'workspace-lesson-resources',
        component: () => import('@/views/workspace/LessonResourcesView.vue'),
        meta: { title: '备课资源 · 齐鲁拾遗' },
      },
      {
        path: 'messages',
        name: 'workspace-messages',
        component: () => import('@/views/workspace/MessagesView.vue'),
        meta: { title: '消息通知 · 齐鲁拾遗' },
      },
    ],
  },
  // 管理控制台：独立布局（朱砂系），整树管理员守卫，与教师工作台物理隔离
  {
    path: '/console',
    component: () => import('@/components/layout/ConsoleLayout.vue'),
    meta: { requiresAdmin: true },
    children: [
      { path: '', redirect: '/console/summary' },
      {
        path: 'summary',
        name: 'console-summary',
        component: () => import('@/views/console/ConsoleSummaryView.vue'),
        meta: { title: '控制台首页 · 齐鲁拾遗' },
      },
      {
        path: 'users',
        name: 'console-users',
        component: () => import('@/views/console/UsersView.vue'),
        meta: { title: '用户管理 · 齐鲁拾遗' },
      },
      {
        path: 'entries',
        name: 'console-entries',
        component: () => import('@/views/console/EntriesGovernView.vue'),
        meta: { title: '条目治理 · 齐鲁拾遗' },
      },
      {
        path: 'taxonomy',
        name: 'console-taxonomy',
        component: () => import('@/views/console/TaxonomyView.vue'),
        meta: { title: '分类词表 · 齐鲁拾遗' },
      },
      {
        path: 'exhibitions',
        name: 'console-exhibitions',
        component: () => import('@/views/console/ExhibitionsView.vue'),
        meta: { title: '数字展览 · 齐鲁拾遗' },
      },
      {
        path: 'announcements',
        name: 'console-announcements',
        component: () => import('@/views/console/AnnouncementsView.vue'),
        meta: { title: '公告管理 · 齐鲁拾遗' },
      },
      {
        path: 'home-cats',
        name: 'console-home-cats',
        component: () => import('@/views/console/HomeCatsView.vue'),
        meta: { title: '分类入库运营 · 齐鲁拾遗' },
      },
      {
        path: 'map-landmarks',
        name: 'console-map-landmarks',
        component: () => import('@/views/console/MapLandmarksView.vue'),
        meta: { title: '地图组件运营 · 齐鲁拾遗' },
      },
      {
        path: 'home-background',
        name: 'console-home-background',
        component: () => import('@/views/console/HomeBackgroundView.vue'),
        meta: { title: '首页背景运营 · 齐鲁拾遗' },
      },
      {
        path: 'ai-content',
        name: 'console-ai-content',
        component: () => import('@/views/console/AiContentView.vue'),
        meta: { title: 'AI内容运营 · 齐鲁拾遗' },
      },
      {
        // 站点装修为分组菜单，默认落到第一个二级页（分类入库运营）
        path: 'site-layout',
        redirect: '/console/home-cats',
      },
      {
        path: 'audit-logs',
        name: 'console-audit-logs',
        component: () => import('@/views/console/AuditLogsView.vue'),
        meta: { title: '审计日志 · 齐鲁拾遗' },
      },
    ],
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(to, _from, savedPosition) {
    if (savedPosition) return savedPosition
    if (to.hash) {
      return { el: to.hash, behavior: 'smooth', top: 88 }
    }
    return { top: 0 }
  },
})

// 教师守卫：无令牌先弹「请先登录」提示，再跳独立登录页并带 redirect；刷新后 user 未恢复时
// 先拉 /users/me；已登录但角色不足（学生）不放行，回到首页。导出供单测直接驱动。
export async function teacherGuard(to: RouteLocationNormalized) {
  if (!to.matched.some((record) => record.meta.requiresTeacher)) return true
  const auth = useAuthStore()
  const common = useCommonStore()
  if (!auth.token) {
    common.showToast('请先登录', 'info')
    return { name: 'login', query: { redirect: to.fullPath } }
  }
  if (!auth.user) {
    try {
      await auth.fetchMe()
    } catch {
      auth.logout()
      common.showToast('登录已失效，请先重新登录', 'info')
      return { name: 'login', query: { redirect: to.fullPath } }
    }
  }
  if (auth.role !== 'teacher' && auth.role !== 'admin') {
    return { name: 'home' }
  }
  return true
}

// 管理员守卫：/console 仅 role=admin 可达。无令牌先弹「请先登录」提示再回登录页带 redirect；
// 已登录但角色不足（学生/教师）落地 403 页而非首页，明确「无权访问」语义。导出供单测驱动。
export async function adminGuard(to: RouteLocationNormalized) {
  if (!to.matched.some((record) => record.meta.requiresAdmin)) return true
  const auth = useAuthStore()
  const common = useCommonStore()
  if (!auth.token) {
    common.showToast('请先登录', 'info')
    return { name: 'login', query: { redirect: to.fullPath } }
  }
  if (!auth.user) {
    try {
      await auth.fetchMe()
    } catch {
      auth.logout()
      common.showToast('登录已失效，请先重新登录', 'info')
      return { name: 'login', query: { redirect: to.fullPath } }
    }
  }
  if (auth.role !== 'admin') {
    return { name: 'forbidden' }
  }
  return true
}

// 登录守卫：/studio 等需登录页。无令牌先弹「请先登录」提示，再跳登录页并带 redirect；
// 刷新后 user 未恢复时先拉 /users/me 恢复身份，失效则清会话回登录页。
export async function authGuard(to: RouteLocationNormalized) {
  if (!to.matched.some((record) => record.meta.requiresAuth)) return true
  const auth = useAuthStore()
  const common = useCommonStore()
  if (!auth.token) {
    common.showToast('请先登录', 'info')
    return { name: 'login', query: { redirect: to.fullPath } }
  }
  if (!auth.user) {
    try {
      await auth.fetchMe()
    } catch {
      auth.logout()
      common.showToast('登录已失效，请先重新登录', 'info')
      return { name: 'login', query: { redirect: to.fullPath } }
    }
  }
  return true
}

router.beforeEach(authGuard)
router.beforeEach(teacherGuard)
router.beforeEach(adminGuard)

router.afterEach((to) => {
  document.title = (to.meta.title as string) ?? '齐鲁拾遗'
})

export default router
