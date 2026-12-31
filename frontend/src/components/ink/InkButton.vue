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
  gap: 6px;
  display: inline-flex;
  border-radius: $radius-pill;
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
  border: 1px solid transparent;
  transition: transform $transition-base, box-shadow $transition-base,
    background-color $transition-base, border-color $transition-base;
  user-select: none;

  &:not(:disabled):active {
    transform: translateY(1px);
  }

  &--sm {
    padding: 8px 20px;
    font-size: $fs-base;
  }
  &--md {
    padding: 9px 20px;
    font-size: $fs-base;
  }
  &--lg {
    padding: 13px 28px;
    font-size: $fs-md;
  }

  &--primary {
    background: linear-gradient(140deg, $color-primary-500, $color-primary-700);
    color: #fff;
    box-shadow: 0 6px 16px rgba(31, 85, 122, 0.28);
    &:not(:disabled):hover {
      box-shadow: 0 8px 22px rgba(31, 85, 122, 0.38);
      transform: translateY(-1px);
    }
  }
  &--jade {
    background: linear-gradient(140deg, $color-jade-400, $color-jade-600);
    color: #fff;
    box-shadow: 0 6px 16px rgba(53, 138, 122, 0.28);
    &:not(:disabled):hover {
      box-shadow: 0 8px 22px rgba(53, 138, 122, 0.38);
      transform: translateY(-1px);
    }
  }
  &--cinnabar {
    background: linear-gradient(140deg, $color-cinnabar-400, $color-cinnabar-600);
    color: #fff;
    box-shadow: 0 6px 16px rgba(200, 64, 47, 0.28);
    &:not(:disabled):hover {
      transform: translateY(-1px);
      box-shadow: 0 8px 22px rgba(200, 64, 47, 0.38);
    }
  }
  &--outline {
    background: rgba(255, 255, 255, 0.72);
    color: $color-primary-700;
    border: 1.5px solid $color-primary-300;
    &:not(:disabled):hover {
      background: #fff;
      border-color: $color-primary-500;
    }
  }
  &--ghost {
    background: rgba(255, 255, 255, 0.72);
    color: $color-primary-700;
    border: 1.5px solid $color-primary-300;
    &:not(:disabled):hover {
      background: #fff;
      border-color: $color-primary-500;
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
