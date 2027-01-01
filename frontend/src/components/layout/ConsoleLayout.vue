<script setup lang="ts">
// 管理控制台骨架：以 WorkspaceLayout 为蓝本，朱砂侧栏区分角色，C2-C5 菜单随分期扩列
import { computed, ref } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import InkIcon from '@/components/common/InkIcon.vue'
import { useAuthStore } from '@/stores/auth'
import '@/styles/element-theme.scss'

interface NavChild {
  path: string
  label: string
}

interface NavItem {
  path: string
  label: string
  icon: string
  // 有 children 时渲染为分组子菜单（如站点装修下的四个运营页）
  children?: NavChild[]
}

const NAV_ITEMS: NavItem[] = [
  { path: '/console/summary', label: '控制台首页', icon: 'grid' },
  { path: '/console/users', label: '用户管理', icon: 'users' },
  { path: '/console/entries', label: '条目治理', icon: 'book' },
  { path: '/console/taxonomy', label: '分类词表', icon: 'tag' },
  { path: '/console/exhibitions', label: '数字展览', icon: 'image' },
  { path: '/console/announcements', label: '公告管理', icon: 'bell' },
  {
    path: '/console/site-layout',
    label: '站点装修',
    icon: 'cog',
    children: [
      { path: '/console/home-cats', label: '分类入库运营' },
      { path: '/console/map-landmarks', label: '地图组件运营' },
      { path: '/console/home-background', label: '首页背景运营' },
      { path: '/console/ai-content', label: 'AI内容运营' },
    ],
  },
  { path: '/console/audit-logs', label: '审计日志', icon: 'shield' },
]

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const drawerOpen = ref(false)

const activePath = computed(() => route.path)
// 顶栏标题：优先命中二级子项（如「分类入库运营」），否则回落分组/一级项
const currentTitle = computed(() => {
  const all = NAV_ITEMS.flatMap((item) => [item, ...(item.children ?? [])])
  return all.find((item) => route.path.startsWith(item.path))?.label ?? '管理控制台'
})

function logout() {
  auth.logout()
  router.push({ name: 'login' })
}
</script>

<template>
  <el-config-provider :locale="zhCn">
    <div class="console-layout">
      <!-- 桌面侧栏 -->
      <aside class="cs-sidebar">
        <RouterLink to="/" class="cs-brand">
          <span class="cs-brand__seal">管</span>
          <span class="cs-brand__text">
            <strong>齐鲁拾遗</strong>
            <em>管理控制台</em>
          </span>
        </RouterLink>

        <el-menu :default-active="activePath" router class="cs-menu">
          <template v-for="item in NAV_ITEMS" :key="item.path">
            <el-sub-menu v-if="item.children" :index="item.path">
              <template #title>
                <InkIcon :name="item.icon" :size="17" />
                <span>{{ item.label }}</span>
              </template>
              <el-menu-item v-for="child in item.children" :key="child.path" :index="child.path">
                {{ child.label }}
              </el-menu-item>
            </el-sub-menu>
            <el-menu-item v-else :index="item.path">
              <InkIcon :name="item.icon" :size="17" />
              <span>{{ item.label }}</span>
            </el-menu-item>
          </template>
        </el-menu>

        <div class="cs-sidebar__foot">
          <p>{{ auth.user?.displayName ?? '管理员' }} · 管理员</p>
          <button class="cs-logout" @click="logout">
            <InkIcon name="close" :size="13" /> 退出登录
          </button>
        </div>
      </aside>

      <!-- 移动端抽屉侧栏 -->
      <el-drawer v-model="drawerOpen" title="管理控制台" direction="ltr" size="260px">
        <el-menu :default-active="activePath" router @select="drawerOpen = false">
          <template v-for="item in NAV_ITEMS" :key="item.path">
            <el-sub-menu v-if="item.children" :index="item.path">
              <template #title>
                <InkIcon :name="item.icon" :size="17" />
                <span>{{ item.label }}</span>
              </template>
              <el-menu-item v-for="child in item.children" :key="child.path" :index="child.path">
                {{ child.label }}
              </el-menu-item>
            </el-sub-menu>
            <el-menu-item v-else :index="item.path">
              <InkIcon :name="item.icon" :size="17" />
              <span>{{ item.label }}</span>
            </el-menu-item>
          </template>
        </el-menu>
      </el-drawer>

      <div class="cs-main">
        <header class="cs-topbar">
          <button class="cs-topbar__menu" aria-label="打开导航" @click="drawerOpen = true">
            <InkIcon name="menu" :size="20" />
          </button>
          <h1 class="cs-topbar__title">{{ currentTitle }}</h1>
          <div class="cs-topbar__right">
            <RouterLink to="/" class="cs-back-link">
              <InkIcon name="home" :size="15" /> 返回前台
            </RouterLink>
            <span class="cs-topbar__user">{{ auth.user?.displayName ?? '管理员' }}</span>
          </div>
        </header>

        <main class="cs-content">
          <RouterView />
        </main>
      </div>
    </div>
  </el-config-provider>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.console-layout {
  display: flex;
  min-height: 100vh;
  background: $color-paper-100;
}

// ---- 侧栏：朱砂渐变，与教师台墨青区分 ----
.cs-sidebar {
  flex-shrink: 0;
  width: 232px;
  display: flex;
  flex-direction: column;
  padding: $sp-5 $sp-4;
  background: linear-gradient(180deg, $color-cinnabar-800, $color-cinnabar-900);
  color: rgba(255, 254, 251, 0.85);
  position: sticky;
  top: 0;
  height: 100vh;
}

.cs-brand {
  display: flex;
  align-items: center;
  gap: $sp-3;
  padding: 0 $sp-2 $sp-5;
  border-bottom: 1px solid rgba(255, 254, 251, 0.12);
  margin-bottom: $sp-4;

  &__seal {
    width: 40px;
    height: 40px;
    border-radius: $radius-base;
    background: linear-gradient(135deg, $color-cinnabar-400, $color-cinnabar-600);
    color: #fff;
    font-family: $font-brush;
    font-size: 22px;
    @include flex-center;
  }

  &__text {
    display: flex;
    flex-direction: column;
    strong {
      font-family: $font-brush;
      font-size: $fs-lg;
      color: #fffefb;
      letter-spacing: 2px;
    }
    em {
      font-style: normal;
      font-size: $fs-xs;
      color: rgba(255, 254, 251, 0.6);
      margin-top: 2px;
    }
  }
}

.cs-menu {
  flex: 1;
  border-right: none;
  background: transparent;

  // 一级菜单项与分组标题（站点装修）共用同一套样式，保证视觉统一
  :deep(.el-menu-item),
  :deep(.el-sub-menu__title) {
    color: rgba(255, 254, 251, 0.78);
    border-radius: $radius-base;
    margin-bottom: 4px;
    height: 44px;
    line-height: 44px;

    &:hover {
      background: rgba(255, 254, 251, 0.08);
      color: #fffefb;
    }
    &.is-active {
      background: rgba(255, 254, 251, 0.14);
      color: #fffefb;
      font-weight: 600;
    }
  }

  // 分组展开时标题保持高亮，展开箭头随主题色
  :deep(.el-sub-menu.is-active > .el-sub-menu__title) {
    color: #fffefb;
  }

  :deep(.el-sub-menu__title .el-sub-menu__icon-arrow) {
    color: rgba(255, 254, 251, 0.55);
  }

  // 二级菜单：内联子菜单背景透明融入朱砂侧栏，条目比一级轻一档（更矮、字号小、缩进弱化）
  :deep(.el-sub-menu .el-menu) {
    background: transparent;

    .el-menu-item {
      height: 38px;
      line-height: 38px;
      margin-bottom: 2px;
      padding-left: 52px !important; // 对齐一级图标后的文字起点
      font-size: $fs-sm;
      color: rgba(255, 254, 251, 0.62);

      &:hover {
        background: rgba(255, 254, 251, 0.08);
        color: #fffefb;
      }
      &.is-active {
        background: rgba(255, 254, 251, 0.14);
        color: #fffefb;
        font-weight: 600;
      }
    }
  }
}

.cs-sidebar__foot {
  border-top: 1px solid rgba(255, 254, 251, 0.12);
  padding-top: $sp-4;
  p {
    font-size: $fs-sm;
    margin-bottom: $sp-2;
  }
}

.cs-logout {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: $fs-xs;
  color: rgba(255, 254, 251, 0.65);
  &:hover {
    color: $color-cinnabar-200;
  }
}

// ---- 主区 ----
.cs-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.cs-topbar {
  height: 64px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: $sp-4;
  padding: 0 $sp-6;
  background: $color-card;
  border-bottom: 1px solid $color-paper-300;
  position: sticky;
  top: 0;
  z-index: $z-header;

  &__menu {
    display: none;
    color: $color-ink-800;
  }

  &__title {
    font-size: $fs-lg;
    font-weight: 600;
    color: $color-ink-900;
  }

  &__right {
    margin-left: auto;
    display: flex;
    align-items: center;
    gap: $sp-5;
  }
}

.cs-back-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: $fs-sm;
  color: $color-cinnabar-600;
}

.cs-topbar__user {
  font-size: $fs-sm;
  color: $color-ink-700;
  padding-left: $sp-4;
  border-left: 1px solid $color-paper-300;
}

.cs-content {
  flex: 1;
  padding: $sp-6;
  max-width: 1440px;
  width: 100%;
  margin: 0 auto;
}

// 移动端：侧栏抽屉化
@include respond-to(lg) {
  .cs-sidebar {
    display: none;
  }
  .cs-topbar__menu {
    display: inline-flex;
  }
  .cs-content {
    padding: $sp-4;
  }
}
</style>
