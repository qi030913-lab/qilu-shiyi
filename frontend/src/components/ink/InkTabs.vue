<script setup lang="ts">
// 国风标签页：横向滚动 + 激活下划线；支持数字角标
export interface TabItem {
  key: string
  label: string
  badge?: number | string
}

defineProps<{
  modelValue: string
  tabs: TabItem[]
}>()

const emit = defineEmits<{
  'update:modelValue': [key: string]
  change: [key: string]
}>()

function pick(key: string) {
  emit('update:modelValue', key)
  emit('change', key)
}
</script>

<template>
  <div class="ink-tabs" role="tablist">
    <button
      v-for="tab in tabs"
      :key="tab.key"
      role="tab"
      :aria-selected="modelValue === tab.key"
      class="ink-tabs__item"
      :class="{ 'is-active': modelValue === tab.key }"
      @click="pick(tab.key)"
    >
      {{ tab.label }}
      <span v-if="tab.badge !== undefined" class="ink-tabs__badge">{{ tab.badge }}</span>
    </button>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.ink-tabs {
  display: flex;
  gap: $sp-6;
  overflow-x: auto;
  @include slim-scroll;
  border-bottom: 1px solid $color-paper-300;

  &__item {
    position: relative;
    flex-shrink: 0;
    padding: $sp-3 2px;
    font-size: $fs-md;
    color: $color-ink-600;
    white-space: nowrap;
    transition: color $transition-base;

    &::after {
      content: '';
      position: absolute;
      left: 0;
      right: 0;
      bottom: -1px;
      height: 3px;
      border-radius: $radius-pill;
      background: linear-gradient(90deg, $color-primary-500, $color-jade-500);
      transform: scaleX(0);
      transition: transform $transition-base;
    }

    &.is-active {
      color: $color-primary-700;
      font-weight: 600;
      &::after {
        transform: scaleX(1);
      }
    }

    &:hover:not(.is-active) {
      color: $color-primary-600;
    }
  }

  &__badge {
    margin-left: 4px;
    padding: 0 7px;
    font-size: $fs-xs;
    line-height: 18px;
    border-radius: $radius-pill;
    background: $color-cinnabar-500;
    color: #fff;
  }
}
</style>
