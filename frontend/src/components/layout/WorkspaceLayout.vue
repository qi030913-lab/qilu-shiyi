<script setup lang="ts">
// 教师工作台外壳：对齐参考站 teacher.html —— 站点顶栏（铃铛 + 用户卡）+ 品牌 Hero（hero--teacher）
// + teacher-shell（纸面侧栏菜单 + 主区）。路由/权限/通知角标/退出逻辑保持不变。
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import InkIcon from '@/components/common/InkIcon.vue'
import BrandEmblem from '@/components/common/BrandEmblem.vue'
import PageHero from '@/components/ink/PageHero.vue'
import { useAuthStore } from '@/stores/auth'
import { getMyStats } from '@/api/profile'
import { avatarTone } from '@/views/workspace/status-maps'
import teacherAvatar from '@/assets/images/workspace/teacher-avatar.jpeg'
import pavilionImg from '@/assets/images/workspace/ink-pavilion-quote.jpeg'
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

// 顶栏主导航（对照前台 mainNav，教师登录后同样可见「教师策展」入口）
const FRONT_NAV = [
  { path: '/', label: '首页' },
  { path: '/map', label: '文化地图' },
  { path: '/entries', label: '文化条目' },
  { path: '/works', label: '学生成果' },
  { path: '/ai', label: 'AI助手' },
  { path: '/workspace', label: '教师策展' },
  { path: '/about', label: '关于我们' },
]

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const drawerOpen = ref(false)
const unread = ref(0)
const scrolled = ref(false)

const activePath = computed(() => route.path)
const currentTitle = computed(
  () => NAV_ITEMS.find((item) => route.path.startsWith(item.path))?.label ?? '教师工作台',
)
const roleLabel = computed(() =>
  auth.role === 'admin' ? '管理员' : auth.role === 'teacher' ? '教师' : '用户',
)

const displayName = computed(() => auth.user?.displayName ?? '教师用户')
const userSchool = computed(() => auth.user?.school || '齐鲁拾遗 · 教师工作台')
const userInitial = computed(() => displayName.value.charAt(0))
const userTone = computed(() => avatarTone(displayName.value))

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
  router.push('/workspace/messages')
}
</script>

<template>
  <el-config-provider :locale="zhCn">
    <div class="workspace-layout">
      <!-- 站点顶栏（layout.css site-header：淡青半透 / 滚动毛玻璃 / 铃铛 + 用户卡） -->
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
              :to="item.path"
              :class="{ 'is-active': route.path === item.path || (item.path === '/workspace' && route.path.startsWith('/workspace')) }"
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

      <!-- 品牌大 Hero（hero--teacher：桌面全高，≤860 矮化为山水底、隐藏 inner） -->
      <PageHero
        class="hero--teacher"
        title="齐鲁拾遗"
        seal="拾遗"
        subtitle="让民间的声音，被看见 · 让齐鲁的故事，被续写"
        sub="教师策展 · 以文化育人 · 用数据点亮成长"
      />

      <!-- 移动端教师身份卡（压在山水 Hero 上，右侧斜诗 + 山亭小景） -->
      <section class="teacher-profile">
        <img
          class="teacher-profile__avatar teacher-profile__avatar--img"
          :src="auth.user?.avatar || teacherAvatar"
          :alt="displayName"
        />
        <div class="teacher-profile__txt">
          <p class="teacher-profile__name">
            {{ displayName }}
            <span class="teacher-badge"><InkIcon name="star" :size="11" />{{ roleLabel }}</span>
          </p>
          <p class="teacher-profile__school">{{ userSchool }}</p>
          <p class="teacher-profile__link">
            以文化育人 · 用数据点亮成长
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6" /></svg>
          </p>
        </div>
        <div class="teacher-profile__poem" aria-hidden="true">
          <p>从山到海</p>
          <p>从历史到生活</p>
          <p>这里是齐鲁</p>
          <p>也是我们的课堂</p>
        </div>
        <img class="teacher-profile__pavilion" :src="pavilionImg" alt="" aria-hidden="true" loading="lazy" />
      </section>

      <div class="container teacher-wrap">
        <div class="teacher-shell">
          <!-- 左侧工作台菜单（移动端隐藏，抽屉替代） -->
          <aside class="teacher-side">
            <h2 class="teacher-side__title">教师工作台</h2>
            <nav class="teacher-side__nav">
              <RouterLink
                v-for="item in NAV_ITEMS"
                :key="item.path"
                :to="item.path"
                :class="{ 'is-active': activePath.startsWith(item.path) }"
              >
                <InkIcon :name="item.icon" :size="18" />
                <span>{{ item.label }}</span>
                <span
                  v-if="item.path === '/workspace/messages' && unread > 0"
                  class="side-badge"
                >{{ unread }}</span>
              </RouterLink>
            </nav>
            <p class="teacher-side__motto">以文化人<br />以行致远</p>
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
            :class="{ 'is-active': activePath.startsWith(item.path) }"
            @click="drawerOpen = false"
          >
            <InkIcon :name="item.icon" :size="18" />
            <span>{{ item.label }}</span>
            <span
              v-if="item.path === '/workspace/messages' && unread > 0"
              class="side-badge"
            >{{ unread }}</span>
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

.workspace-layout {
  min-height: 100vh;
}

// ---------- 顶栏（layout.css site-header） ----------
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

// 铃铛（layout.css header-bell）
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

// 用户卡（layout.css header-user）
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

// ---------- Hero（hero--teacher） ----------
// 桌面沿用 PageHero 全高品牌 Hero（同参考 .hero min-height 392）；
// ≤860 按 teacher.css 矮化为 182px 山水底并隐藏 inner，身份卡上叠。
.hero--teacher {
  margin-top: calc(-1 * #{$header-height});
}

// ---------- 移动端身份卡（teacher.css teacher-profile，桌面隐藏） ----------
.teacher-profile {
  display: none;
}

// ---------- 外壳：侧栏 + 主区（teacher.css teacher-shell） ----------
.teacher-wrap {
  padding-top: 20px;
  padding-bottom: 28px;
}

.teacher-shell {
  display: grid;
  grid-template-columns: 204px 1fr;
  gap: 18px;
  align-items: stretch;
  // 应用外壳：左右两栏统一固定为一屏高度，右侧内容在栏内滚动，页面不再整体滚动
  height: calc(100vh - #{$header-height} - 48px); // 48 = teacher-wrap 上下内边距之和
}

.teacher-side {
  // 高度由外壳等高拉伸对齐（与右侧一致），诗词与退出按钮钉底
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
    // 诗词与退出按钮钉在侧栏底部，撑满等高后的剩余空间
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
  // 右侧内容区内部滚动，高度与左侧侧栏一致（外壳固定）
  overflow-y: auto;
  scrollbar-width: thin;
}

// ---------- 抽屉菜单 ----------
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

// ---------- 响应式：平板 ≤1360 ----------
@media (max-width: 1360px) {
  .teacher-shell { grid-template-columns: 184px 1fr; }
  .ws-header__inner { gap: 18px; }
  .ws-nav a { padding: 8px 8px; font-size: 14px; }
}

@include respond-to(laptop) {
  .ws-brand__text small { display: none; }
  .ws-nav a { padding: 8px 9px; font-size: 14.5px; }
}

// ---------- 响应式：手机 ≤860（teacher.css 移动重排） ----------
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

  // Hero 矮化为山水底，身份卡上叠
  .workspace-layout .hero--teacher {
    height: 182px;
    min-height: 0;
    align-items: flex-start;
    margin-top: -60px;
    padding-top: 60px;
  }
  .workspace-layout .hero--teacher :deep(.page-hero__inner) { display: none; }

  .teacher-profile {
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

    &__avatar--img {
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

  .teacher-badge {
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

  // 外壳展平：侧栏隐藏，主区单列，恢复整页滚动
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