<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useSiteStore } from '@/stores/site'
import { visibleOrdered } from '@/utils/layoutView'

const route = useRoute()
const site = useSiteStore()

// C5：移动底栏显隐/排序/文案走装修树；图标仍按键映射，白名单保证不会出现无图标的新 key
const tabs = computed(() => visibleOrdered(site.tree.nav.mobile))

// 线性图标：key 与装修树 nav.mobile 的白名单 key 对应
const icons: Record<string, string> = {
  home: 'M3 11.5 12 4l9 7.5M5.5 10v10h13V10',
  map: 'M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Zm0 0v14m6-12v14',
  entries: 'M5 4h11l3 3v13H5V4Zm4 5h6m-6 4h6m-6 4h4',
  ai: 'M12 3v2m0 14v2M3 12h2m14 0h2M6.3 6.3l1.4 1.4m8.6 8.6 1.4 1.4m0-11.4-1.4 1.4M7.7 16.3l-1.4 1.4M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z',
  account: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0',
}
</script>

<template>
  <!-- 全部 Tab 被隐藏时连固定底栏一起缺席，避免空栏占位 -->
  <nav v-if="tabs.length" class="mobile-tabbar">
    <RouterLink
      v-for="tab in tabs"
      :key="tab.key"
      :to="tab.path"
      class="mobile-tabbar__item"
      :class="{ 'is-active': route.path === tab.path || route.path.startsWith(tab.path + '/') }"
    >
      <svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
        <path :d="icons[tab.key]" />
      </svg>
      <span>{{ tab.label }}</span>
    </RouterLink>
  </nav>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.mobile-tabbar {
  display: none;
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: $z-tabbar;
  height: calc(#{$tabbar-height} + env(safe-area-inset-bottom));
  padding-bottom: env(safe-area-inset-bottom);
  background: rgba(255, 254, 251, 0.97);
  border-top: 1px solid rgba(28, 43, 51, 0.08);
  box-shadow: 0 -4px 18px rgba(28, 43, 51, 0.08);

  &__item {
    flex: 1;
    @include flex-center;
    flex-direction: column;
    gap: 3px;
    font-size: 11px;
    color: $color-ink-500;
    transition: color $transition-base;

    &.is-active {
      color: $color-primary-600;
      font-weight: 700;
    }
  }

  // 仅移动端显示，并为页面内容预留底部安全距离
  @include respond-to(tablet) {
    display: flex;
  }
}
</style>
