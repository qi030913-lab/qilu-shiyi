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
  padding: 5px 13px;
  border-radius: $radius-pill;
  font-size: $fs-sm;
  font-weight: 600;
  line-height: 1.4;
  white-space: nowrap;
  border: 1px solid transparent;

  &--lg {
    padding: 6px 16px;
    font-size: $fs-base;
  }
  &.is-round {
    border-radius: $radius-pill;
  }

  &--primary {
    color: $color-primary-700;
    background: $color-primary-50;
    border-color: rgba(31, 85, 122, 0.22);
  }
  &--jade {
    color: $color-jade-700;
    background: $color-jade-50;
    border-color: rgba(53, 138, 122, 0.25);
  }
  &--cinnabar {
    color: $color-cinnabar-700;
    background: $color-cinnabar-50;
    border-color: rgba(200, 64, 47, 0.25);
  }
  &--ochre {
    color: $color-ochre-700;
    background: $color-ochre-50;
    border-color: rgba(185, 138, 72, 0.3);
  }
  &--neutral {
    color: $color-ink-600;
    background: rgba(28, 43, 51, 0.06);
  }
}
</style>
