<script setup lang="ts">
// 加载态：骨架屏（统一骨架体系）。可整页或嵌入区域。
// minHeight 用于页面级骨架占位，使加载态与真实内容高度接近，
// 避免数据到达后页脚大幅位移（CLS）。
// text 仅作无障碍播报（视觉上纯骨架，与 InkSkeleton 同一 shimmer 视觉）。
import InkSkeleton from './InkSkeleton.vue'

withDefaults(
  defineProps<{
    text?: string
    fullscreen?: boolean
    minHeight?: string
  }>(),
  { text: '加载中…', fullscreen: false, minHeight: undefined },
)
</script>

<template>
  <div
    :class="['loading-block', { 'loading-block--fullscreen': fullscreen }]"
    :style="minHeight ? { minHeight } : undefined"
    role="status"
    :aria-label="text"
  >
    <div class="loading-block__lines" aria-hidden="true">
      <InkSkeleton class="loading-block__title" height="20px" width="46%" radius="6px" />
      <InkSkeleton height="14px" width="100%" radius="6px" />
      <InkSkeleton height="14px" width="92%" radius="6px" />
      <InkSkeleton height="14px" width="76%" radius="6px" />
    </div>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.loading-block {
  @include flex-center;
  flex-direction: column;
  padding: $sp-12;
  width: 100%;

  &--fullscreen {
    position: fixed;
    inset: 0;
    z-index: $z-toast;
    background: rgba(253, 251, 245, 0.85);
  }

  &__lines {
    display: flex;
    flex-direction: column;
    gap: $sp-3;
    width: min(560px, 100%);
  }

  &__title {
    margin-bottom: $sp-2;
  }
}
</style>
