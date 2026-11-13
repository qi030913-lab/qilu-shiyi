<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import InkIcon from '@/components/common/InkIcon.vue'
import { useAuthStore } from '@/stores/auth'
import { getMyStats } from '@/api/profile'
import '@/styles/element-theme.scss'

interface NavItem {
  path: string
  label: string
  icon: string
}

const NAV_ITEMS: NavItem[] = [
  { path: '/workspace/dashboard', label: '工作台首页', icon: 'grid' },
  { path: '/workspace/curation', label: '策展审核', icon: 'shield' },
  { path: '/workspace/teaching-data', label: '教学数据', icon: 'target' },
  { path: '/workspace/classes', label: '班级管理', icon: 'users' },
  { path: '/workspace/works', label: '作品管理', icon: 'image' },
  { path: '/workspace/entries', label: '条目管理', icon: 'book' },
  { path: '/workspace/lesson-resources', label: '备课资源', icon: 'doc' },
  { path: '/workspace/messages', label: '消息通知', icon: 'bell' },
]

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const drawerOpen = ref(false)
const unread = ref(0)

const activePath = computed(() => route.path)
const currentTitle = computed(
  () => NAV_ITEMS.find((item) => route.path.startsWith(item.path))?.label ?? '教师工作台',
)
const roleLabel = computed(() =>
  auth.role === 'admin' ? '管理员' : auth.role === 'teacher' ? '教师' : '用户',
)

onMounted(async () => {
  if (!auth.isLoggedIn) return
  try {
    const stats = await getMyStats()
    unread.value = stats.unreadNotifications
  } catch {
    // 通知角标失败不阻塞工作台
  }
})

function logout() {
  auth.logout()
  router.push({ name: 'login' })
}
</script>

<template>
  <el-config-provider :locale="zhCn">
    <div class="workspace-layout">
      <!-- 桌面侧栏 -->
      <aside class="ws-sidebar">
        <RouterLink to="/" class="ws-brand">
          <span class="ws-brand__seal">齐</span>
          <span class="ws-brand__text">
            <strong>齐鲁拾遗</strong>
            <em>教师策展工作台</em>
          </span>
        </RouterLink>

        <el-menu :default-active="activePath" router class="ws-menu">
          <el-menu-item v-for="item in NAV_ITEMS" :key="item.path" :index="item.path">
            <InkIcon :name="item.icon" :size="17" />
            <span>{{ item.label }}</span>
            <el-badge
              v-if="item.path === '/workspace/messages' && unread > 0"
              :value="unread"
              class="ws-menu__badge"
            />
          </el-menu-item>
        </el-menu>

        <div class="ws-sidebar__foot">
          <p>{{ auth.user?.displayName ?? '教师用户' }} · {{ roleLabel }}</p>
          <button class="ws-logout" @click="logout">
            <InkIcon name="close" :size="13" /> 退出登录
          </button>
        </div>
      </aside>

      <!-- 移动端抽屉侧栏 -->
      <el-drawer v-model="drawerOpen" title="教师工作台" direction="ltr" size="260px">
        <el-menu :default-active="activePath" router @select="drawerOpen = false">
          <el-menu-item v-for="item in NAV_ITEMS" :key="item.path" :index="item.path">
            <InkIcon :name="item.icon" :size="17" />
            <span>{{ item.label }}</span>
          </el-menu-item>
        </el-menu>
      </el-drawer>

      <div class="ws-main">
        <header class="ws-topbar">
          <button class="ws-topbar__menu" aria-label="打开导航" @click="drawerOpen = true">
            <InkIcon name="menu" :size="20" />
          </button>
          <h1 class="ws-topbar__title">{{ currentTitle }}</h1>
          <div class="ws-topbar__right">
            <RouterLink to="/" class="ws-back-link">
              <InkIcon name="home" :size="15" /> 返回前台
            </RouterLink>
            <span class="ws-topbar__user">{{ auth.user?.displayName ?? '教师用户' }}</span>
          </div>
        </header>

        <main class="ws-content">
          <RouterView />
        </main>
      </div>
    </div>
  </el-config-provider>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.workspace-layout {
  display: flex;
  min-height: 100vh;
  background: $color-paper-100;
}

// ---- 侧栏 ----
.ws-sidebar {
  flex-shrink: 0;
  width: 232px;
  display: flex;
  flex-direction: column;
  padding: $sp-5 $sp-4;
  background: linear-gradient(180deg, $color-primary-800, $color-primary-900);
  color: rgba(255, 254, 251, 0.85);
  position: sticky;
  top: 0;
  height: 100vh;
}

.ws-brand {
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
    background: linear-gradient(135deg, $color-cinnabar-500, $color-cinnabar-700);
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

.ws-menu {
  flex: 1;
  border-right: none;
  background: transparent;

  :deep(.el-menu-item) {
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

  &__badge {
    margin-left: auto;
  }
}

.ws-sidebar__foot {
  border-top: 1px solid rgba(255, 254, 251, 0.12);
  padding-top: $sp-4;
  p {
    font-size: $fs-sm;
    margin-bottom: $sp-2;
  }
}

.ws-logout {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: $fs-xs;
  color: rgba(255, 254, 251, 0.65);
  &:hover {
    color: $color-cinnabar-300;
  }
}

// ---- 主区 ----
.ws-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.ws-topbar {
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

.ws-back-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: $fs-sm;
  color: $color-primary-600;
}

.ws-topbar__user {
  font-size: $fs-sm;
  color: $color-ink-700;
  padding-left: $sp-4;
  border-left: 1px solid $color-paper-300;
}

.ws-content {
  flex: 1;
  padding: $sp-6;
  max-width: 1440px;
  width: 100%;
  margin: 0 auto;
}

// 移动端：侧栏抽屉化
@include respond-to(lg) {
  .ws-sidebar {
    display: none;
  }
  .ws-topbar__menu {
    display: inline-flex;
  }
  .ws-content {
    padding: $sp-4;
  }
}
</style>
