<script setup lang="ts">
// 加载态：水墨圆环旋转 + 文案；可整页或嵌入区域。
// minHeight 用于页面级骨架占位，使加载态与真实内容高度接近，
// 避免数据到达后页脚大幅位移（CLS）。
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
  >
    <span class="loading-block__spinner" aria-hidden="true" />
    <p class="loading-block__text">{{ text }}</p>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.loading-block {
  @include flex-center;
  flex-direction: column;
  gap: $sp-3;
  padding: $sp-12;
  color: $color-ink-500;

  &--fullscreen {
    position: fixed;
    inset: 0;
    z-index: $z-toast;
    background: rgba(253, 251, 245, 0.85);
  }

  &__spinner {
    width: 38px;
    height: 38px;
    border-radius: 50%;
    border: 3px solid $color-primary-100;
    border-top-color: $color-primary-600;
    animation: ink-spin 0.8s linear infinite;
  }

  &__text {
    font-size: $fs-sm;
  }

  @keyframes ink-spin {
    to {
      transform: rotate(360deg);
    }
  }
}
</style>
