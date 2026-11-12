<script setup lang="ts">
// 区块标题：墨色竖条 + 标题 + 右侧“查看更多/自定义操作”
withDefaults(
  defineProps<{
    title: string
    moreText?: string
    to?: string
  }>(),
  { moreText: '', to: '' },
)
</script>

<template>
  <div class="section-title-bar">
    <h2 class="section-title-bar__name">{{ title }}</h2>
    <div class="section-title-bar__extra">
      <slot name="extra" />
      <RouterLink v-if="to && moreText" :to="to" class="section-title-bar__more">
        {{ moreText }}
        <span class="arrow">›</span>
      </RouterLink>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.section-title-bar {
  @include flex-between;
  margin-bottom: $sp-5;

  &__name {
    @include flex-center;
    gap: $sp-3;
    font-size: $fs-xl;
    font-weight: 600;
    color: $color-ink-900;

    &::before {
      content: '';
      width: 4px;
      height: 20px;
      border-radius: $radius-pill;
      background: linear-gradient($color-primary-500, $color-jade-500);
    }
  }

  &__extra {
    @include flex-center;
    gap: $sp-3;
  }

  &__more {
    font-size: $fs-sm;
    color: $color-ink-500;
    transition: color $transition-base;

    .arrow {
      font-size: $fs-md;
    }
    &:hover {
      color: $color-primary-600;
    }
  }
}
</style>
