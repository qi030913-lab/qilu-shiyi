<script setup lang="ts">
// 国风主按钮：墨青/青绿/朱砂实心 + 描边/幽灵，悬浮带墨晕上浮
type ButtonVariant = 'primary' | 'jade' | 'cinnabar' | 'outline' | 'ghost'
type ButtonSize = 'sm' | 'md' | 'lg'

withDefaults(
  defineProps<{
    variant?: ButtonVariant
    size?: ButtonSize
    block?: boolean
    disabled?: boolean
    type?: 'button' | 'submit' | 'reset'
  }>(),
  {
    variant: 'primary',
    size: 'md',
    block: false,
    disabled: false,
    type: 'button',
  },
)
</script>

<template>
  <button
    class="ink-btn"
    :class="[`ink-btn--${variant}`, `ink-btn--${size}`, { 'is-block': block }]"
    :type="type"
    :disabled="disabled"
  >
    <slot />
  </button>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.ink-btn {
  @include flex-center;
  gap: $sp-2;
  display: inline-flex;
  border-radius: $radius-base;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
  border: 1px solid transparent;
  transition: all $transition-base;
  user-select: none;

  &--sm {
    padding: 7px 14px;
    font-size: $fs-sm;
  }
  &--md {
    padding: 10px 20px;
    font-size: $fs-base;
  }
  &--lg {
    padding: 13px 28px;
    font-size: $fs-md;
  }

  &--primary {
    background: linear-gradient(135deg, $color-primary-500, $color-primary-700);
    color: #fff;
    box-shadow: $shadow-sm;
    &:not(:disabled):hover {
      box-shadow: $shadow-ink;
      transform: translateY(-1px);
    }
  }
  &--jade {
    background: linear-gradient(135deg, $color-jade-400, $color-jade-600);
    color: #fff;
    box-shadow: $shadow-sm;
    &:not(:disabled):hover {
      box-shadow: 0 0 12px rgba(53, 138, 122, 0.35);
      transform: translateY(-1px);
    }
  }
  &--cinnabar {
    background: linear-gradient(135deg, $color-cinnabar-400, $color-cinnabar-600);
    color: #fff;
    &:not(:disabled):hover {
      transform: translateY(-1px);
      box-shadow: 0 0 12px rgba(200, 64, 47, 0.35);
    }
  }
  &--outline {
    background: transparent;
    color: $color-primary-600;
    border-color: $color-primary-300;
    &:not(:disabled):hover {
      background: $color-primary-50;
      border-color: $color-primary-500;
    }
  }
  &--ghost {
    background: transparent;
    color: $color-ink-700;
    &:not(:disabled):hover {
      background: rgba(28, 43, 51, 0.05);
    }
  }

  &.is-block {
    display: flex;
    width: 100%;
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
}
</style>
