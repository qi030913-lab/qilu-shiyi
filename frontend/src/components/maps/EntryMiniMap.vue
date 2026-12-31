<script setup lang="ts">
// 条目详情"相关地图位置"：薄封装首页 InkMap，完整复用其视觉栈
// （SVG 地形贴图 + 近岸泡沫 + 图块厚度 + 点景插画 + 悬浮投影）
// 省域全图 + 条目所在市高亮（pinnedCity 模式）+ 朱砂涟漪条目标记
// 悬停高亮市时向外发 city-hover 事件，供外部浮卡（loc-card）跟随显隐
import { computed, onMounted, ref } from 'vue'
import type { EChartsType } from 'echarts/core'
import InkMap from './InkMap/InkMap.vue'
import type { MapMarker } from './InkMap/layers/scatter'

const props = defineProps<{
  adcode: number
  location: [number, number]
  title: string
  regionName?: string
  height?: number
}>()

const emit = defineEmits<{
  'city-hover': [hovering: boolean]
}>()

// 条目本身作为精选标记：朱砂涟漪 + 白描边标签（首页精选条目同款）
const markers = computed<MapMarker[]>(() => [
  {
    adcode: props.adcode,
    name: props.title,
    value: props.location,
    featured: true,
    regionName: props.regionName,
  },
])

// regionName（如"潍坊市寒亭区"）是否指向该地市要素（"潍坊市"）
function isPinned(name?: string): boolean {
  const region = props.regionName?.trim()
  if (!region || !name) return false
  return region.startsWith(name) || region.startsWith(name.replace(/市$/, ''))
}

// ECharts geo 区域悬停事件 → 是否悬停在高亮市上
function onChartEvent(params: { type?: string; componentType?: string; name?: string }) {
  if (params.type === 'globalout') {
    emit('city-hover', false)
    return
  }
  if (params.componentType !== 'geo') return
  emit('city-hover', params.type === 'mouseover' && isPinned(params.name))
}

const inkRef = ref<InstanceType<typeof InkMap> | null>(null)

// VChart 在 geo 就绪后才挂载 chart 实例，逐帧重试直到可绑定事件
function bindHoverEvents(retry = 0) {
  const comp = inkRef.value?.getInstance() as { chart?: EChartsType } | undefined
  const inst = comp?.chart
  if (!inst || inst.isDisposed()) {
    if (retry < 12) requestAnimationFrame(() => bindHoverEvents(retry + 1))
    return
  }
  inst.on('mouseover', onChartEvent)
  inst.on('mouseout', onChartEvent)
  inst.on('globalout', onChartEvent)
}

onMounted(() => {
  void bindHoverEvents()
})
</script>

<template>
  <InkMap
    ref="inkRef"
    bare
    landmarks
    readonly
    :pinned-city="regionName"
    :markers="markers"
    :region-stats="[]"
    :height="height ?? 240"
    :show-decor="false"
  />
</template>
