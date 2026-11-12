<script setup lang="ts">
// 宣纸卡片：默认静态描边卡，hover 时上浮 + 加深水墨柔影
withDefaults(
  defineProps<{
    hover?: boolean
    padding?: string
  }>(),
  { hover: false, padding: '' },
)
</script>

<template>
  <div class="ink-card" :class="{ 'is-hover': hover }" :style="padding ? { padding } : {}">
    <slot />
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.ink-card {
  @include paper-card;

  &.is-hover {
    cursor: pointer;
    @include paper-card-hover;
  }
}
</style>
