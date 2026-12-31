<script setup lang="ts">
// 统一分页条（加载更多）：白底胶囊按钮 + 加载态 + 到底提示，全站列表分页唯一出口
// 用法：<InkLoadMore :has-more="hasMore" :loading="loadingMore" :total="total" @more="loadMore" />
withDefaults(
  defineProps<{
    /** 是否还有下一页：true 显示按钮，false 显示到底提示 */
    hasMore: boolean
    /** 加载中：按钮进入禁用 + 加载文案 */
    loading?: boolean
    /** 总条数：到底提示中展示"共 N 条"（不传则省略） */
    total?: number
    /** 按钮文案 */
    text?: string
    /** 加载中文案 */
    loadingText?: string
    /** 到底提示文案 */
    endText?: string
    /** 是否展示到底提示（无更多时不提示的列表页传 false） */
    showEnd?: boolean
  }>(),
  {
    loading: false,
    total: undefined,
    text: '加载更多',
    loadingText: '加载中…',
    endText: '已经到底啦',
    showEnd: true,
  },
)

const emit = defineEmits<{ more: [] }>()
</script>

<template>
  <div v-if="hasMore || showEnd" class="ink-load-more">
    <button
      v-if="hasMore"
      type="button"
      class="ink-load-more__btn"
      :class="{ 'is-loading': loading }"
      :disabled="loading"
      @click="emit('more')"
    >
      <span v-if="loading" class="ink-load-more__spinner" aria-hidden="true" />
      {{ loading ? loadingText : text }}
    </button>
    <p v-else class="ink-load-more__end">
      <slot name="end">—— {{ endText }}<template v-if="total !== undefined">，共 {{ total }} 条</template> ——</slot>
    </p>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;

.ink-load-more {
  display: flex;
  justify-content: center;
  margin-top: 28px;

  &__btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 9px;
    min-width: 220px;
    height: 46px;
    padding: 0 34px;
    border-radius: $radius-pill;
    background: $color-card;
    border: 1.5px solid rgba(31, 85, 122, 0.28);
    color: $color-primary-700;
    font-size: 14.5px;
    font-weight: 700;
    cursor: pointer;
    transition: all $transition-base;

    &:hover:not(:disabled) {
      background: $color-primary-50;
      border-color: $color-primary-400;
      transform: translateY(-2px);
      box-shadow: $shadow-base;
    }
    &:disabled {
      opacity: 0.6;
      cursor: default;
    }
  }

  // 加载态旋转指示：墨青描边圆环
  &__spinner {
    width: 15px;
    height: 15px;
    flex: none;
    border-radius: 50%;
    border: 2px solid rgba(31, 85, 122, 0.25);
    border-top-color: $color-primary-600;
    animation: ink-load-more-spin 0.8s linear infinite;
  }

  &__end {
    text-align: center;
    font-size: $fs-sm;
    color: $color-ink-400;
  }
}

@keyframes ink-load-more-spin {
  to { transform: rotate(360deg); }
}
</style>
