<script setup lang="ts">
// 学生工作台外壳：样式与教师工作台（WorkspaceLayout）同构 —— 站点顶栏（铃铛 + 用户卡）
// + 品牌 Hero（hero--teacher 复用）+ teacher-shell（纸面侧栏菜单 + 主区），内容区换学生导航。
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import InkIcon from '@/components/common/InkIcon.vue'
import BrandEmblem from '@/components/common/BrandEmblem.vue'
import PageHero from '@/components/ink/PageHero.vue'
import { useAuthStore } from '@/stores/auth'
import { getMyStats } from '@/api/profile'
import { avatarTone } from '@/views/workspace/status-maps'
import studentAvatar from '@/assets/images/workspace/student-avatar-1.jpeg'
import pavilionImg from '@/assets/images/workspace/ink-pavilion-quote.jpeg'
import '@/styles/element-theme.scss'

interface NavItem {
  path: string
  label: string
  icon: string
}

// 学生侧栏菜单：工作台首页为核心，发布/我的作品/我的班级/个人中心均嵌入右侧主区（与教师工作台同构）
const NAV_ITEMS: NavItem[] = [
  { path: '/studio', label: '工作台首页', icon: 'grid' },
  { path: '/studio/publish', label: '发布作品', icon: 'send' },
  { path: '/studio/works', label: '我的作品', icon: 'doc' },
  { path: '/studio/class', label: '我的班级', icon: 'school' },
  { path: '/studio/account', label: '个人中心', icon: 'users' },
]

// 侧栏高亮规则：首页精确匹配，其余前缀匹配（避免 /studio 前缀把两个菜单同时点亮）
function isActive(item: NavItem) {
  return item.path === '/studio' ? route.path === '/studio' : route.path.startsWith(item.path)
}

// 顶栏主导航（与前台 AppHeader 同源，「策展」入口对教师指 /workspace、对学生指 /studio，
// 外壳内教师/管理员仍可经 /workspace 到教师工作台，学生停留 /studio）
const FRONT_NAV = [
  { path: '/', label: '首页' },
  { path: '/map', label: '文化地图' },
  { path: '/entries', label: '文化条目' },
  { path: '/works', label: '学生成果' },
  { path: '/ai', label: 'AI助手' },
  { path: '/workspace', label: '策展' },
  { path: '/about', label: '关于我们' },
]

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const drawerOpen = ref(false)
const unread = ref(0)
const scrolled = ref(false)

const currentTitle = computed(
  () => NAV_ITEMS.find((item) => isActive(item))?.label ?? '学生工作台',
)

const displayName = computed(() => auth.user?.displayName ?? '同学')
const userSchool = computed(() => auth.user?.school || '齐鲁拾遗 · 学生工作台')
const userInitial = computed(() => displayName.value.charAt(0))
const userTone = computed(() => avatarTone(displayName.value))

// 「策展」入口按角色分流：学生（及未识别角色）留在 /studio，教师/管理员去教师工作台
const curationPath = computed(() =>
  auth.role === 'teacher' || auth.role === 'admin' ? '/workspace' : '/studio',
)

function onScroll() {
  scrolled.value = window.scrollY > 24
}

onMounted(async () => {
  onScroll()
  window.addEventListener('scroll', onScroll, { passive: true })
  if (!auth.isLoggedIn) return
  try {
    const stats = await getMyStats()
    unread.value = stats.unreadNotifications
  } catch {
    // 通知角标失败不阻塞工作台
  }
})

onUnmounted(() => window.removeEventListener('scroll', onScroll))

function logout() {
  auth.logout()
  router.push({ name: 'login' })
}

function openMessages() {
  // 学生消息通知聚合在工作台内的个人中心
  router.push('/studio/account')
}
</script>

<template>
  <el-config-provider :locale="zhCn">
    <div class="studio-layout">
      <!-- 站点顶栏：与教师工作台同一套 ws-header 样式 -->
      <header class="ws-header" :class="{ 'is-scrolled': scrolled }">
        <div class="ws-header__inner container">
          <RouterLink to="/" class="ws-brand">
            <BrandEmblem :size="46" />
            <span class="ws-brand__text">
              <strong class="brush-title">齐鲁拾遗</strong>
              <small>齐鲁乡土活态文化数字中枢</small>
            </span>
          </RouterLink>

          <nav class="ws-nav" aria-label="主导航">
            <RouterLink
              v-for="item in FRONT_NAV"
              :key="item.path"
              :to="item.path === '/workspace' ? curationPath : item.path"
              :class="{ 'is-active': route.path === item.path || (item.path === '/workspace' && route.path.startsWith('/studio')) }"
            >
              {{ item.label }}
            </RouterLink>
          </nav>

          <div class="ws-header__actions">
            <button class="header-bell" type="button" aria-label="消息通知" @click="openMessages">
              <InkIcon name="bell" :size="20" />
              <b v-if="unread > 0" class="header-bell__badge">{{ unread }}</b>
            </button>
            <div class="header-user">
              <img
                v-if="auth.user?.avatar"
                class="header-user__avatar"
                :src="auth.user.avatar"
                :alt="displayName"
              />
              <span
                v-else
                class="header-user__avatar ws-avatar"
                :style="{ background: userTone }"
              >{{ userInitial }}</span>
              <span class="header-user__text">
                <b>{{ displayName }}</b>
                <small>{{ userSchool }}</small>
              </span>
            </div>
            <button class="ws-hamburger" type="button" aria-label="打开导航" @click="drawerOpen = true">
              <InkIcon name="menu" :size="21" />
            </button>
          </div>
        </div>
      </header>

      <!-- 品牌大 Hero（复用 hero--teacher 矮化规则，文案换学生口径） -->
      <PageHero
        class="hero--teacher"
        title="齐鲁拾遗"
        seal="拾遗"
        subtitle="让民间的声音，被看见 · 让齐鲁的故事，被续写"
        sub="学生工作台 · 记录乡土 · 共写齐鲁"
      />

      <!-- 移动端学生身份卡（压在山水 Hero 上，与教师身份卡同款布局） -->
      <section class="student-profile">
        <img
          class="student-profile__avatar"
          :src="auth.user?.avatar || studentAvatar"
          :alt="displayName"
        />
        <div class="student-profile__txt">
          <p class="student-profile__name">
            {{ displayName }}
            <span class="student-badge"><InkIcon name="star" :size="11" />学生</span>
          </p>
          <p class="student-profile__school">{{ userSchool }}</p>
          <p class="student-profile__link">
            青春的笔，也能书写家乡的故事
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6" /></svg>
          </p>
        </div>
        <div class="student-profile__poem" aria-hidden="true">
          <p>把课堂所学</p>
          <p>写成家乡的故事</p>
          <p>让民间被看见</p>
        </div>
        <img class="student-profile__pavilion" :src="pavilionImg" alt="" aria-hidden="true" loading="lazy" />
      </section>

      <div class="container teacher-wrap">
        <div class="teacher-shell">
          <!-- 左侧工作台菜单（移动端隐藏，抽屉替代） -->
          <aside class="teacher-side">
            <h2 class="teacher-side__title">学生工作台</h2>
            <nav class="teacher-side__nav">
              <RouterLink
                v-for="item in NAV_ITEMS"
                :key="item.path"
                :to="item.path"
                :class="{ 'is-active': isActive(item) }"
              >
                <InkIcon :name="item.icon" :size="18" />
                <span>{{ item.label }}</span>
                <span
                  v-if="item.path === '/studio/account' && unread > 0"
                  class="side-badge"
                >{{ unread }}</span>
              </RouterLink>
            </nav>
            <p class="teacher-side__motto">青春之笔<br />书写乡土</p>
            <button class="teacher-side__logout" type="button" @click="logout">
              <InkIcon name="close" :size="13" /> 退出登录
            </button>
          </aside>

          <div class="teacher-main">
            <RouterView />
          </div>
        </div>
      </div>

      <!-- 移动端抽屉侧栏 -->
      <el-drawer v-model="drawerOpen" :title="currentTitle" direction="ltr" size="260px">
        <nav class="ws-drawer-nav">
          <RouterLink
            v-for="item in NAV_ITEMS"
            :key="item.path"
            :to="item.path"
            :class="{ 'is-active': isActive(item) }"
            @click="drawerOpen = false"
          >
            <InkIcon :name="item.icon" :size="18" />
            <span>{{ item.label }}</span>
          </RouterLink>
        </nav>
        <button class="ws-drawer-logout" type="button" @click="logout">
          <InkIcon name="close" :size="13" /> 退出登录
        </button>
      </el-drawer>
    </div>
  </el-config-provider>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

// 外壳样式与 WorkspaceLayout 完全同构：顶栏/品牌/导航/铃铛/用户卡/侧栏 shell
// 直接复用同名类样式（此处为独立作用域副本，保证两外壳可各自演进）

.workspace-layout,
.studio-layout {
  min-height: 100vh;
}

.ws-header {
  position: sticky;
  top: 0;
  z-index: $z-header;
  height: $header-height;
  background: rgba(238, 244, 248, 0.55);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  transition: background-color $transition-base, box-shadow $transition-base;

  &.is-scrolled {
    background: rgba(255, 254, 251, 0.94);
    box-shadow: $shadow-sm;
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
  }

  &__inner {
    height: 100%;
    display: flex;
    align-items: center;
    gap: 28px;
  }

  &__actions {
    display: flex;
    align-items: center;
    gap: 12px;
    flex: none;
    margin-left: auto;
  }
}

.ws-brand {
  display: flex;
  align-items: center;
  gap: 11px;
  flex: none;

  &__text {
    line-height: 1.2;
    strong {
      display: block;
      font-size: 27px;
      color: $color-primary-800;
      letter-spacing: 0.08em;
    }
    small {
      font-size: 11.5px;
      color: $color-ink-500;
      letter-spacing: 0.18em;
      white-space: nowrap;
    }
  }
}

.ws-nav {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-inline: auto;

  a {
    position: relative;
    padding: 8px 11px;
    font-size: 15px;
    font-weight: 600;
    color: $color-ink-800;
    border-radius: $radius-sm;
    white-space: nowrap;
    transition: color $transition-base;

    &::after {
      content: '';
      position: absolute;
      left: 50%;
      bottom: 0;
      width: 0;
      height: 3px;
      border-radius: 3px;
      background: linear-gradient(90deg, $color-primary-500, $color-primary-700);
      transform: translateX(-50%);
      transition: width $transition-base;
    }

    &:hover { color: $color-primary-600; }
    &.is-active { color: $color-primary-700; }
    &.is-active::after { width: 60%; }
  }
}

.header-bell {
  position: relative;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  color: $color-primary-700;
  background: rgba(255, 255, 255, 0.82);
  border: 1px solid rgba(31, 85, 122, 0.18);
  flex: none;
  cursor: pointer;

  &__badge {
    position: absolute;
    top: -3px;
    right: -3px;
    min-width: 17px;
    height: 17px;
    padding: 0 4px;
    border-radius: 9px;
    background: $color-danger;
    color: #fff;
    font-size: 10.5px;
    font-weight: 800;
    line-height: 17px;
    text-align: center;
  }
}

.header-user {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 4px 12px 4px 5px;
  border-radius: $radius-pill;
  background: rgba(255, 255, 255, 0.85);
  border: 1px solid rgba(31, 85, 122, 0.18);
  flex: none;

  &__avatar {
    width: 36px;
    height: 36px;
    border-radius: 50%;
    object-fit: cover;
    border: 2px solid #fff;
    box-shadow: 0 1px 6px rgba(22, 56, 80, 0.18);
  }

  &__text {
    display: flex;
    flex-direction: column;
    line-height: 1.25;
    text-align: left;
    b { font-size: 14px; color: $color-ink-900; }
    small { font-size: 11px; color: $color-ink-500; white-space: nowrap; }
  }
}

.ws-avatar {
  display: grid;
  place-items: center;
  color: #fff;
  font-weight: 700;
}

.ws-hamburger {
  display: none;
  width: 40px;
  height: 40px;
  border-radius: $radius-base;
  place-items: center;
  background: rgba(255, 255, 255, 0.85);
  border: 1px solid rgba(31, 85, 122, 0.2);
  color: $color-primary-700;
  cursor: pointer;
}

.hero--teacher {
  margin-top: calc(-1 * #{$header-height});
}

.student-profile {
  display: none;
}

.teacher-wrap {
  padding-top: 20px;
  padding-bottom: 28px;
}

.teacher-shell {
  display: grid;
  grid-template-columns: 204px 1fr;
  gap: 18px;
  align-items: stretch;
  height: calc(100vh - #{$header-height} - 48px);
}

.teacher-side {
  display: flex;
  flex-direction: column;
  background: rgba(255, 254, 251, 0.95);
  border: $border-light;
  border-radius: $radius-lg;
  box-shadow: $shadow-sm;
  padding: 18px 12px;

  &__title {
    font-size: 17px;
    font-weight: 800;
    color: $color-ink-900;
    padding: 0 10px 12px;
    border-bottom: $border-light;
    margin-bottom: 10px;
  }

  &__nav a {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 11px;
    border-radius: $radius-base;
    font-size: 14px;
    font-weight: 600;
    color: $color-ink-700;
    margin-bottom: 3px;
    transition: background $transition-base, color $transition-base;

    svg { width: 18px; height: 18px; flex: none; }
    &:hover { background: $color-primary-50; color: $color-primary-700; }
    &.is-active {
      color: #fff;
      background: linear-gradient(140deg, $color-primary-500, $color-primary-700);
      box-shadow: 0 6px 16px rgba(31, 85, 122, 0.28);
    }
  }

  &__motto {
    margin-top: auto;
    padding-top: 16px;
    border-top: $border-light;
    font-family: $font-brush;
    font-size: 17px;
    line-height: 1.9;
    text-align: center;
    color: rgba(44, 62, 72, 0.6);
    letter-spacing: 0.15em;
  }

  &__logout {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    width: 100%;
    margin-top: 12px;
    padding: 8px 0;
    font-size: $fs-xs;
    color: $color-ink-500;
    border-radius: $radius-base;
    cursor: pointer;
    transition: color $transition-base, background $transition-base;
    &:hover { color: $color-cinnabar-600; background: $color-cinnabar-50; }
  }
}

.side-badge {
  margin-left: auto;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: $radius-pill;
  background: $color-cinnabar-500;
  color: #fff;
  font-size: 11px;
  font-weight: 800;
  display: grid;
  place-items: center;
}

.teacher-main {
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 18px;
  overflow-y: auto;
  scrollbar-width: thin;
}

.ws-drawer-nav {
  display: flex;
  flex-direction: column;

  a {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 11px 12px;
    border-radius: $radius-base;
    font-size: 14px;
    font-weight: 600;
    color: $color-ink-700;
    margin-bottom: 3px;

    svg { width: 18px; height: 18px; flex: none; }
    &:hover { background: $color-primary-50; color: $color-primary-700; }
    &.is-active {
      color: #fff;
      background: linear-gradient(140deg, $color-primary-500, $color-primary-700);
    }
  }
}

.ws-drawer-logout {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 16px;
  padding: 10px 12px;
  font-size: $fs-sm;
  color: $color-ink-500;
  cursor: pointer;
  &:hover { color: $color-cinnabar-600; }
}

@media (max-width: 1360px) {
  .teacher-shell { grid-template-columns: 184px 1fr; }
  .ws-header__inner { gap: 18px; }
  .ws-nav a { padding: 8px 8px; font-size: 14px; }
}

@include respond-to(laptop) {
  .ws-brand__text small { display: none; }
  .ws-nav a { padding: 8px 9px; font-size: 14.5px; }
}

@include respond-to(tablet) {
  .ws-header {
    height: 60px;
    background: transparent;
    backdrop-filter: none;
    -webkit-backdrop-filter: none;

    &.is-scrolled {
      background: rgba(255, 254, 251, 0.95);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
    }
  }
  .ws-header__inner { gap: 10px; }
  .ws-brand {
    :deep(svg) { width: 40px; height: 40px; }
    &__text strong { font-size: 24px; }
    &__text small { display: block; font-size: 10.5px; letter-spacing: 0.12em; }
  }
  .ws-nav,
  .header-bell,
  .header-user { display: none; }
  .ws-hamburger { display: grid; }

  .studio-layout .hero--teacher {
    height: 182px;
    min-height: 0;
    align-items: flex-start;
    margin-top: -60px;
    padding-top: 60px;
  }
  .studio-layout .hero--teacher :deep(.page-hero__inner) { display: none; }

  .student-profile {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    position: relative;
    z-index: 2;
    min-height: 118px;
    margin: -112px 0 12px;
    padding: 0 2px;
    width: calc(100% - 24px);
    margin-inline: auto;

    &__avatar {
      display: block;
      width: 64px;
      height: 64px;
      object-fit: cover;
      background: #fff;
      border-radius: 50%;
      border: 2px solid rgba(255, 255, 255, 0.92);
      box-shadow: 0 2px 12px rgba(22, 56, 80, 0.24);
      flex: none;
    }

    &__txt { position: relative; z-index: 2; padding-top: 2px; }

    &__name {
      font-size: 19px;
      font-weight: 800;
      color: $color-ink-900;
      display: flex;
      align-items: center;
      gap: 8px;
    }

    &__school { margin-top: 4px; font-size: 13px; color: $color-ink-700; }

    &__link {
      margin-top: 5px;
      font-size: 12.5px;
      color: $color-primary-700;
      display: inline-flex;
      align-items: center;
      gap: 3px;
    }

    &__poem {
      display: block;
      position: absolute;
      right: 4px;
      top: -6px;
      transform: rotate(-8deg);
      font-family: $font-brush;
      font-size: 11.5px;
      line-height: 1.55;
      color: rgba(44, 62, 72, 0.74);
      letter-spacing: 0.08em;
      text-shadow: 0 1px 6px rgba(245, 249, 252, 0.95);
      pointer-events: none;
      p { white-space: nowrap; }
    }

    &__pavilion {
      display: block;
      position: absolute;
      right: 0;
      bottom: -4px;
      width: 82px;
      height: 54px;
      object-fit: cover;
      object-position: 68% 62%;
      border-radius: 10px;
      opacity: 0.92;
      box-shadow: 0 2px 10px rgba(22, 56, 80, 0.2);
      pointer-events: none;
    }
  }

  .student-badge {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    font-size: 11px;
    font-weight: 700;
    color: #fff;
    background: linear-gradient(145deg, #4d88ae, #1f557a);
    border-radius: $radius-pill;
    padding: 2px 9px;
  }

  .teacher-wrap {
    width: calc(100% - 24px);
    padding-inline: 0;
    padding-top: 12px;
  }
  .teacher-shell { display: block; min-width: 0; height: auto; }
  .teacher-side { display: none; }
  .teacher-main { gap: 12px; overflow: visible; }
}
</style>
