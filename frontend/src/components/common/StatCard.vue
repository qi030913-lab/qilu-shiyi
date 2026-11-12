<script setup lang="ts">
// 平台指标卡：墨青图标位 + 大数字 + 标签 + 副说明
import InkIcon from './InkIcon.vue'

withDefaults(
  defineProps<{
    icon: string
    value: string
    label: string
    sub?: string
  }>(),
  { sub: '' },
)
</script>

<template>
  <div class="stat-card">
    <span class="stat-card__icon"><InkIcon :name="icon" :size="22" /></span>
    <div class="stat-card__text">
      <p class="stat-card__value">{{ value }}</p>
      <p class="stat-card__label">{{ label }}</p>
      <p v-if="sub" class="stat-card__sub">{{ sub }}</p>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.stat-card {
  display: flex;
  align-items: center;
  gap: $sp-3;
  padding: $sp-4;
  border-radius: $radius-base;
  background: $color-primary-50;
  transition: background $transition-base;

  &:hover {
    background: $color-primary-100;
  }

  &__icon {
    flex-shrink: 0;
    width: 44px;
    height: 44px;
    border-radius: $radius-base;
    @include flex-center;
    color: $color-primary-600;
    background: rgba(47, 109, 150, 0.12);
  }

  &__value {
    font-size: $fs-2xl;
    font-weight: 700;
    color: $color-primary-700;
    line-height: 1.2;
    font-family: $font-song;
  }

  &__label {
    font-size: $fs-sm;
    color: $color-ink-700;
  }

  &__sub {
    font-size: $fs-xs;
    color: $color-ink-400;
    margin-top: 2px;
  }
}
</style>
