<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import InkButton from '@/components/ink/InkButton.vue'
import BrandEmblem from '@/components/common/BrandEmblem.vue'
import InkIcon from '@/components/common/InkIcon.vue'
import { useAuthStore } from '@/stores/auth'
import { useSiteStore } from '@/stores/site'
import { visibleOrdered } from '@/utils/layoutView'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const site = useSiteStore()
const menuOpen = ref(false)
const keyword = ref('')
const scrolled = ref(false)

// C5：品牌文案与主导航显隐/排序走装修树，store 加载失败时整体回落默认树，渲染永不缺项
const brandName = computed(() => site.tree.branding.siteName)
const brandSub = computed(() => site.tree.branding.brandSub)
const mainNavItems = computed(() => visibleOrdered(site.tree.nav.main))

// 仅管理员可见控制台入口；教师/学生不渲染，深链访问由 adminGuard 拦截落地 403
const isAdmin = computed(() => auth.role === 'admin')

function onScroll() {
  scrolled.value = window.scrollY > 24
}

onMounted(() => {
  onScroll()
  window.addEventListener('scroll', onScroll, { passive: true })
})
onUnmounted(() => window.removeEventListener('scroll', onScroll))

function search() {
  router.push({ path: '/search', query: keyword.value ? { q: keyword.value } : {} })
}

function go(path: string) {
  menuOpen.value = false
  router.push(path)
}
</script>

<template>
  <header class="app-header" :class="{ 'is-scrolled': scrolled }">
    <div class="app-header__bar container">
      <!-- 品牌 -->
      <RouterLink to="/" class="brand" @click="menuOpen = false">
        <span class="brand__badge" aria-hidden="true">
          <BrandEmblem :size="46" />
        </span>
        <span class="brand__text">
          <strong class="brand__name brush-title">{{ brandName }}</strong>
          <small class="brand__sub">{{ brandSub }}</small>
        </span>
      </RouterLink>

      <!-- PC 导航 -->
      <nav class="main-nav">
        <RouterLink
          v-for="item in mainNavItems"
          :key="item.key"
          :to="item.path"
          class="main-nav__link"
          :class="{ 'is-active': route.path === item.path || route.path.startsWith(item.path + '/') }"
        >
          {{ item.label }}
        </RouterLink>
      </nav>

      <!-- PC 搜索 + 账户 -->
      <div class="header-actions">
        <div class="header-search">
          <input
            v-model="keyword"
            type="search"
            placeholder="搜索你感兴趣的齐鲁文化…"
            class="header-search__input"
            @keyup.enter="search"
          />
          <button class="header-search__btn" aria-label="搜索" @click="search">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" stroke-linecap="round" />
            </svg>
          </button>
        </div>
        <RouterLink v-if="isAdmin" to="/console" class="header-actions__console">
          <InkIcon name="seal" :size="15" /> 管理控制台
        </RouterLink>
        <InkButton variant="ghost" size="sm" class="header-actions__login" @click="go('/login')">登录</InkButton>
        <InkButton size="sm" class="header-actions__register" @click="go('/register')">注册</InkButton>

        <!-- 移动端汉堡 -->
        <button
          class="hamburger"
          :class="{ 'is-open': menuOpen }"
          aria-label="菜单"
          @click="menuOpen = !menuOpen"
        >
          <span /><span /><span />
        </button>
      </div>
    </div>

    <!-- 移动端抽屉菜单 -->
    <Transition name="drawer">
      <div v-if="menuOpen" class="mobile-drawer">
        <RouterLink
          v-for="item in mainNavItems"
          :key="item.key"
          :to="item.path"
          class="mobile-drawer__link"
          @click="go(item.path)"
        >
          {{ item.label }}
        </RouterLink>
        <RouterLink v-if="isAdmin" to="/console" class="mobile-drawer__console" @click="go('/console')">
          <InkIcon name="seal" :size="16" /> 管理控制台
        </RouterLink>
        <div class="mobile-drawer__auth">
          <InkButton variant="outline" block @click="go('/login')">登录</InkButton>
          <InkButton block @click="go('/register')">注册</InkButton>
        </div>
      </div>
    </Transition>
  </header>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.app-header {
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

  &__bar {
    display: flex;
    align-items: center;
    gap: 28px;
    height: 100%;
  }
}

.brand {
  display: flex;
  align-items: center;
  gap: 11px;
  flex: none;

  &__badge {
    @include flex-center;
  }
  &__text {
    display: flex;
    flex-direction: column;
    line-height: 1.2;
  }
  &__name {
    font-size: 27px;
    color: $color-primary-800;
    letter-spacing: 0.08em;
  }
  &__sub {
    font-size: 11.5px;
    color: $color-ink-500;
    letter-spacing: 0.18em;
    white-space: nowrap;
  }
}

.main-nav {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-inline: auto;

  &__link {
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
    &:hover {
      color: $color-primary-600;
    }
    &.is-active {
      color: $color-primary-700;
      &::after {
        width: 60%;
      }
    }
  }
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: none;
}

.header-search {
  display: flex;
  align-items: center;
  width: 248px;
  height: 40px;
  padding-left: 14px;
  background: rgba(255, 255, 255, 0.85);
  border: 1px solid rgba(31, 85, 122, 0.22);
  border-radius: $radius-pill;
  transition: border-color $transition-base, box-shadow $transition-base;

  &:focus-within {
    border-color: $color-primary-400;
    box-shadow: $shadow-ink;
  }
  &__input {
    flex: 1;
    min-width: 0;
    border: 0;
    outline: 0;
    background: transparent;
    font-size: 13px;
    color: $color-ink-800;

    &::placeholder {
      color: $color-ink-400;
    }
  }
  &__btn {
    @include flex-center;
    width: 34px;
    height: 34px;
    margin-right: 3px;
    border-radius: 50%;
    color: #fff;
    background: linear-gradient(140deg, $color-primary-500, $color-primary-700);
    transition: transform $transition-base;
    flex: none;

    &:hover {
      transform: scale(1.06);
    }
  }
}

.header-actions__console {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: $fs-sm;
  font-weight: 600;
  color: $color-primary-700;
  white-space: nowrap;
  background: rgba(255, 255, 255, 0.7);
  border: 1.5px solid $color-primary-300;
  border-radius: $radius-pill;
  padding: 7px 14px;
  transition: background $transition-base, border-color $transition-base;

  &:hover {
    background: #fff;
    border-color: $color-primary-500;
  }
}

.hamburger {
  display: none;
  flex-direction: column;
  justify-content: center;
  gap: 5px;
  width: 40px;
  height: 40px;
  padding: 8px;
  border-radius: $radius-base;
  background: rgba(255, 255, 255, 0.85);
  border: 1px solid rgba(31, 85, 122, 0.2);

  span {
    height: 2px;
    width: 100%;
    background: $color-primary-700;
    border-radius: 2px;
    transition: transform $transition-base, opacity $transition-base;
  }
  &.is-open {
    span:nth-child(1) {
      transform: translateY(7px) rotate(45deg);
    }
    span:nth-child(2) {
      opacity: 0;
    }
    span:nth-child(3) {
      transform: translateY(-7px) rotate(-45deg);
    }
  }
}

.mobile-drawer {
  padding: $sp-4 $sp-6 $sp-6;
  background: rgba(255, 254, 251, 0.97);
  border-bottom: $border-light;
  box-shadow: $shadow-base;

  &__link {
    display: block;
    padding: $sp-4 0;
    font-size: $fs-md;
    color: $color-ink-800;
    border-bottom: $border-light;
  }
  &__console {
    display: flex;
    align-items: center;
    gap: $sp-2;
    padding: $sp-4 0;
    font-size: $fs-md;
    font-weight: 600;
    color: $color-primary-700;
    border-bottom: $border-light;
  }

  &__auth {
    display: flex;
    gap: $sp-3;
    margin-top: $sp-5;
  }
}

.drawer-enter-active,
.drawer-leave-active {
  transition: all 0.25s ease;
}
.drawer-enter-from,
.drawer-leave-to {
  opacity: 0;
  transform: translateY(-10px);
}

// ---- 响应式：小屏笔记本 ----
@media (max-width: 1360px) {
  .app-header__bar {
    gap: 18px;
  }
  .main-nav__link {
    padding: 8px 8px;
    font-size: 14px;
  }
  .header-search {
    width: 200px;
  }
  .header-actions {
    gap: 8px;
  }
}

@include respond-to(laptop) {
  .main-nav__link {
    padding: 8px 9px;
    font-size: 14.5px;
  }
  .header-search {
    width: 190px;
  }
  .brand__sub {
    display: none;
  }
}

// ---- 响应式：手机 ----
@include respond-to(tablet) {
  .app-header {
    height: auto;
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
    background: transparent;

    &.is-scrolled {
      background: rgba(255, 254, 251, 0.95);
    }
  }
  .app-header__bar {
    flex-wrap: wrap;
    gap: 10px;
    padding: 12px 16px 8px;
    width: 100%;
  }
  .brand__badge :deep(svg),
  .brand__badge {
    width: 40px;
    height: 40px;
  }
  .brand__name {
    font-size: 24px;
  }
  .brand__sub {
    display: block;
    font-size: 10.5px;
    letter-spacing: 0.12em;
  }
  .main-nav,
  .header-actions__login,
  .header-actions__register,
  .header-actions__console {
    display: none;
  }
  .header-actions {
    margin-left: auto;
  }
  .hamburger {
    display: flex;
  }
  .header-search {
    width: 100%;
    order: 3;
    flex-basis: 100%;
    height: 42px;
  }
}
</style>
