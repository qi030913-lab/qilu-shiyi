<script setup lang="ts">
// 区块标题：渐变图标块 + 毛笔字 + 右侧“查看更多”（对齐静态高保真版 section-head）
import InkIcon from '@/components/common/InkIcon.vue'

withDefaults(
  defineProps<{
    title: string
    icon?: string
    moreText?: string
    to?: string
  }>(),
  { icon: '', moreText: '', to: '' },
)
</script>

<template>
  <div class="section-title-bar">
    <span v-if="icon" class="section-title-bar__icon" aria-hidden="true">
      <InkIcon :name="icon" :size="19" />
    </span>
    <h2 class="section-title-bar__name">{{ title }}</h2>
    <div class="section-title-bar__extra">
      <slot name="extra" />
      <RouterLink v-if="to && moreText" :to="to" class="section-title-bar__more">
        {{ moreText }}
        <InkIcon name="arrowRight" :size="15" />
      </RouterLink>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.section-title-bar {
  display: flex;
  align-items: center;
  gap: $sp-2;
  margin-bottom: $sp-5;

  &__icon {
    width: 34px;
    height: 34px;
    border-radius: $radius-base;
    display: grid;
    place-items: center;
    color: #fff;
    background: linear-gradient(145deg, $color-primary-500, $color-primary-700);
    flex: none;
  }

  &__name {
    font-family: $font-brush;
    font-weight: 400;
    font-size: $fs-xl;
    color: $color-ink-900;
    letter-spacing: 0.04em;
  }

  &__extra {
    margin-left: auto;
    @include flex-center;
    gap: $sp-3;
  }

  &__more {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    font-size: $fs-sm;
    color: $color-primary-600;
    transition: gap $transition-base, color $transition-base;

    &:hover {
      gap: 5px;
      color: $color-primary-700;
    }
  }
}
</style>