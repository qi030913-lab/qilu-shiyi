<script setup lang="ts">
import { useCommonStore } from '@/stores/common'

const common = useCommonStore()

const icons: Record<string, string> = {
  success: 'M5 13l4 4L19 7',
  error: 'M6 6l12 12M18 6 6 18',
  info: 'M12 8h.01M11 12h1v4h1',
}
</script>

<template>
  <div class="ink-toast">
    <TransitionGroup name="toast">
      <div v-for="toast in common.toasts" :key="toast.id" :class="['ink-toast__item', `ink-toast__item--${toast.type}`]">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path :d="icons[toast.type]" />
        </svg>
        <span class="ink-toast__msg">{{ toast.message }}</span>
        <button class="ink-toast__close" aria-label="关闭" @click="common.dismiss(toast.id)">×</button>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;

.ink-toast {
  position: fixed;
  top: calc(#{$header-height} + #{$sp-3});
  right: $sp-6;
  z-index: $z-toast;
  display: flex;
  flex-direction: column;
  gap: $sp-3;
  pointer-events: none;

  &__item {
    pointer-events: auto;
    display: flex;
    align-items: center;
    gap: $sp-2;
    min-width: 240px;
    max-width: 380px;
    padding: $sp-3 $sp-4;
    border-radius: $radius-base;
    background: $color-card;
    box-shadow: $shadow-base;
    border-left: 4px solid $color-primary-500;
    font-size: $fs-sm;

    &--success {
      border-left-color: $color-jade-500;
      color: $color-jade-700;
    }
    &--error {
      border-left-color: $color-cinnabar-500;
      color: $color-cinnabar-700;
    }
    &--info {
      border-left-color: $color-primary-500;
      color: $color-primary-700;
    }
  }

  &__msg {
    flex: 1;
    color: $color-ink-800;
  }
  &__close {
    font-size: 18px;
    line-height: 1;
    color: $color-ink-400;
    &:hover {
      color: $color-ink-800;
    }
  }
}

.toast-enter-active,
.toast-leave-active {
  transition: all 0.3s ease;
}
.toast-enter-from {
  opacity: 0;
  transform: translateX(40px);
}
.toast-leave-to {
  opacity: 0;
  transform: translateX(40px);
}
</style>
