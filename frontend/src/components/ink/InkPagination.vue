<script setup lang="ts">
// 统一分页条：上一页 / 页码（超宽自动省略号）/ 下一页 + 总条数
// 全站数字分页唯一出口：:page :total :page-size + @change
// 与 InkLoadMore（加载更多式）互补：整页替换型列表用本组件
import { computed } from 'vue'
import InkIcon from '@/components/common/InkIcon.vue'

const props = withDefaults(
  defineProps<{
    /** 当前页（从 1 开始） */
    page: number
    /** 总条数 */
    total: number
    /** 每页条数 */
    pageSize?: number
    /** 禁用整条（列表加载中） */
    disabled?: boolean
    /** 是否展示"共 N 条" */
    showTotal?: boolean
  }>(),
  { pageSize: 6, disabled: false, showTotal: true },
)

const emit = defineEmits<{ change: [page: number] }>()

const totalPages = computed(() => Math.max(1, Math.ceil(props.total / props.pageSize)))

// 页码序列：首尾常驻，当前页 ±1，间隔以省略号收拢
const pages = computed<(number | '…')[]>(() => {
  const tp = totalPages.value
  const cur = Math.min(Math.max(1, props.page), tp)
  if (tp <= 7) return Array.from({ length: tp }, (_, i) => i + 1)
  const set = new Set<number>([1, tp, cur - 1, cur, cur + 1].filter((n) => n >= 1 && n <= tp))
  const list: (number | '…')[] = []
  let prev = 0
  for (const n of [...set].sort((a, b) => a - b)) {
    if (prev && n - prev > 1) list.push('…')
    list.push(n)
    prev = n
  }
  return list
})

function go(p: number) {
  if (props.disabled || p === props.page || p < 1 || p > totalPages.value) return
  emit('change', p)
}
</script>

<template>
  <nav v-if="totalPages > 1" class="ink-pagination" aria-label="分页">
    <span v-if="showTotal" class="ink-pagination__total">共 {{ total }} 条</span>
    <button
      type="button"
      class="ink-pagination__nav"
      :disabled="disabled || page <= 1"
      @click="go(page - 1)"
    >
      <InkIcon name="arrowRight" :size="14" class="ink-pagination__nav-ico ink-pagination__nav-ico--prev" />
      上一页
    </button>
    <template v-for="(p, i) in pages" :key="`${p}-${i}`">
      <span v-if="p === '…'" class="ink-pagination__ellipsis">…</span>
      <button
        v-else
        type="button"
        class="ink-pagination__page"
        :class="{ 'is-active': p === page }"
        :disabled="disabled"
        @click="go(p)"
      >
        {{ p }}
      </button>
    </template>
    <button
      type="button"
      class="ink-pagination__nav"
      :disabled="disabled || page >= totalPages"
      @click="go(page + 1)"
    >
      下一页
      <InkIcon name="arrowRight" :size="14" />
    </button>
  </nav>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;

.ink-pagination {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 28px;

  &__total {
    margin-right: 6px;
    font-size: $fs-sm;
    color: $color-ink-500;
  }

  &__page,
  &__nav {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    background: $color-card;
    border: 1.5px solid rgba(31, 85, 122, 0.28);
    color: $color-primary-700;
    font-weight: 700;
    cursor: pointer;
    transition: all $transition-base;

    &:hover:not(:disabled):not(.is-active) {
      background: $color-primary-50;
      border-color: $color-primary-400;
    }
    &:disabled {
      opacity: 0.45;
      cursor: default;
    }
  }

  // 页码圆钮
  &__page {
    width: 38px;
    height: 38px;
    border-radius: 50%;
    font-size: 14px;

    // 当前页：墨青渐变实底（对齐后台 el-pagination active 的墨青渐变）
    &.is-active {
      background: linear-gradient(145deg, $color-primary-500, $color-primary-700);
      border-color: transparent;
      color: #fff;
      box-shadow: 0 4px 12px rgba(31, 85, 122, 0.35);
      cursor: default;
    }
  }

  // 上一页 / 下一页胶囊
  &__nav {
    height: 38px;
    padding: 0 18px;
    border-radius: $radius-pill;
    font-size: 13.5px;
    white-space: nowrap;

    svg { width: 14px; height: 14px; }
    &-ico--prev { transform: rotate(180deg); }
  }

  &__ellipsis {
    min-width: 22px;
    text-align: center;
    color: $color-ink-400;
    user-select: none;
  }
}
</style>
