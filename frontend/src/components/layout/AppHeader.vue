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

// 首页顶部：导航透明叠在 Hero 山水上；滚动后或离开首页恢复宣纸毛玻璃
const isTransparent = computed(() => route.path === '/' && !scrolled.value)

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
  <header class="app-header" :class="{ 'app-header--transparent': isTransparent }">
    <div class="app-header__bar container">
      <!-- 品牌 -->
      <RouterLink to="/" class="brand" @click="menuOpen = false">
        <span class="brand__badge" aria-hidden="true">
          <BrandEmblem :size="42" />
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
  @include frosted;
  border-bottom: $border-light;
  transition: background $transition-base, box-shadow $transition-base, border-color $transition-base;

  // 首页顶部透明：直接叠在 Hero 山水照片上
  &--transparent {
    background: transparent;
    border-bottom-color: transparent;
    box-shadow: none;
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }

  &__bar {
    @include flex-between;
    gap: $sp-4;
    height: $header-height;
  }
}

.brand {
  display: flex;
  align-items: center;
  gap: $sp-3;
  flex-shrink: 0;

  &__badge {
    @include flex-center;
  }
  &__text {
    display: flex;
    flex-direction: column;
    line-height: 1.2;
  }
  &__name {
    font-size: $fs-2xl;
  }
  &__sub {
    font-size: 11px;
    color: $color-ink-500;
    letter-spacing: 0.05em;
  }
}

.main-nav {
  display: flex;
  gap: $sp-5;
  flex: 1;
  justify-content: center;

  &__link {
    position: relative;
    padding: $sp-2 2px;
    font-size: $fs-md;
    color: $color-ink-700;
    white-space: nowrap;
    transition: color $transition-base;

    &::after {
      content: '';
      position: absolute;
      left: 0;
      right: 0;
      bottom: -4px;
      height: 2px;
      border-radius: $radius-pill;
      background: $color-primary-600;
      transform: scaleX(0);
      transition: transform $transition-base;
    }
    &:hover {
      color: $color-primary-600;
    }
    &.is-active {
      color: $color-primary-700;
      font-weight: 600;
      &::after {
        transform: scaleX(1);
      }
    }
  }

  @include respond-to(lg) {
    display: none;
  }
}

.header-actions {
  display: flex;
  align-items: center;
  gap: $sp-3;
  flex-shrink: 0;
}

.header-search {
  display: flex;
  align-items: center;
  background: $color-card;
  border: 1px solid $color-paper-300;
  border-radius: $radius-pill;
  padding-left: $sp-4;
  transition: border-color $transition-base;

  &:focus-within {
    border-color: $color-primary-400;
  }
  &__input {
    width: 220px;
    border: none;
    outline: none;
    background: transparent;
    font-size: $fs-sm;
    padding: 8px 0;
  }
  &__btn {
    @include flex-center;
    width: 36px;
    height: 36px;
    border-radius: 50%;
    color: #fff;
    background: $color-primary-600;
    margin: 2px;
  }

  @include respond-to(lg) {
    display: none;
  }
}

.header-actions__login,
.header-actions__register {
  @include respond-to(lg) {
    display: none;
  }
}

.header-actions__console {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: $fs-sm;
  color: $color-cinnabar-600;
  white-space: nowrap;
  border: 1px solid $color-cinnabar-200;
  border-radius: $radius-pill;
  padding: 6px $sp-3;
  transition: background $transition-base, color $transition-base;

  &:hover {
    background: $color-cinnabar-50;
  }

  @include respond-to(lg) {
    display: none;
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

  span {
    height: 2px;
    width: 100%;
    background: $color-ink-800;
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

  @include respond-to(lg) {
    display: flex;
  }
}

.mobile-drawer {
  padding: $sp-4 $sp-6 $sp-6;
  background: $color-card;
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
    color: $color-cinnabar-600;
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
</style>
