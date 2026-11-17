<script setup lang="ts">
// sortablejs 薄封装：仅控制台装修页使用，动态 import() 把 sortablejs 拆进控制台异步 chunk，
// 公开包零增量。onEnd 只抛出下标事件，由父组件 splice 数组、Vue 负责回收 DOM，禁止此处直改 DOM。
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type SortableType from 'sortablejs'

const props = withDefaults(
  defineProps<{
    disabled?: boolean
    // 拖拽手柄选择器；不传则整行可拖
    handle?: string
    // 动画毫秒，默认与 Element 过渡节奏接近
    animation?: number
  }>(),
  { disabled: false, handle: undefined, animation: 160 },
)

const emit = defineEmits<{
  reorder: [payload: { oldIndex: number; newIndex: number }]
}>()

const containerEl = ref<HTMLElement>()
let sortable: SortableType | null = null

onMounted(async () => {
  const { default: Sortable } = await import('sortablejs')
  if (!containerEl.value) return
  sortable = Sortable.create(containerEl.value, {
    animation: props.animation,
    handle: props.handle,
    disabled: props.disabled,
    onEnd: (event) => {
      const { oldIndex, newIndex } = event
      if (oldIndex === undefined || newIndex === undefined || oldIndex === newIndex) return
      emit('reorder', { oldIndex, newIndex })
    },
  })
})

// 编辑器加载/禁用态切换时同步 Sortable 开关
watch(
  () => props.disabled,
  (disabled) => sortable?.option('disabled', disabled),
)

onBeforeUnmount(() => {
  sortable?.destroy()
  sortable = null
})
</script>

<template>
  <div ref="containerEl" class="sortable-list">
    <slot />
  </div>
</template>

<style scoped lang="scss">
.sortable-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
</style>
