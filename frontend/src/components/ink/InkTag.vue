<script setup lang="ts">
// 国风标签：分类、状态、专题角标
type TagType = 'primary' | 'jade' | 'cinnabar' | 'ochre' | 'neutral'

withDefaults(
  defineProps<{
    type?: TagType
    round?: boolean
    size?: 'sm' | 'md'
  }>(),
  { type: 'neutral', round: false, size: 'sm' },
)
</script>

<template>
  <span
    class="ink-tag"
    :class="[`ink-tag--${type}`, { 'is-round': round, 'ink-tag--lg': size === 'md' }]"
  >
    <slot />
  </span>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;

.ink-tag {
  display: inline-flex;
  align-items: center;
  padding: 2px 10px;
  border-radius: $radius-sm;
  font-size: $fs-xs;
  line-height: 1.6;
  white-space: nowrap;

  &--lg {
    padding: 4px 14px;
    font-size: $fs-sm;
  }
  &.is-round {
    border-radius: $radius-pill;
  }

  &--primary {
    color: $color-primary-700;
    background: $color-primary-50;
  }
  &--jade {
    color: $color-jade-700;
    background: $color-jade-50;
  }
  &--cinnabar {
    color: $color-cinnabar-700;
    background: $color-cinnabar-50;
  }
  &--ochre {
    color: $color-ochre-700;
    background: $color-ochre-50;
  }
  &--neutral {
    color: $color-ink-600;
    background: rgba(28, 43, 51, 0.06);
  }
}
</style>
