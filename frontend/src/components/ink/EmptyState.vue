<script setup lang="ts">
// 空状态：图标位 + 主文案 + 提示 + 操作插槽
withDefaults(
  defineProps<{
    text?: string
    hint?: string
  }>(),
  { text: '暂无数据', hint: '' },
)
</script>

<template>
  <div class="empty-state">
    <div class="empty-state__icon">
      <slot name="icon">
        <!-- 简笔水墨卷轴占位图标 -->
        <svg viewBox="0 0 64 64" width="56" height="56" fill="none" aria-hidden="true">
          <rect x="14" y="12" width="36" height="40" rx="4" stroke="#9aabb2" stroke-width="2" />
          <path d="M22 26h20M22 33h20M22 40h12" stroke="#c2ccd1" stroke-width="2" stroke-linecap="round" />
        </svg>
      </slot>
    </div>
    <p class="empty-state__text">{{ text }}</p>
    <p v-if="hint" class="empty-state__hint">{{ hint }}</p>
    <div v-if="$slots.action" class="empty-state__action">
      <slot name="action" />
    </div>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.empty-state {
  @include flex-center;
  flex-direction: column;
  padding: $sp-12 $sp-6;
  text-align: center;

  &__icon {
    margin-bottom: $sp-4;
    opacity: 0.7;
  }
  &__text {
    font-size: $fs-md;
    color: $color-ink-600;
  }
  &__hint {
    margin-top: $sp-1;
    font-size: $fs-sm;
    color: $color-ink-500;
  }
  &__action {
    margin-top: $sp-5;
  }
}
</style>
