<script setup lang="ts">
// 条目详情“相关地图位置”迷你地图：单边界 + 单标记，无下钻无工具栏
import { computed, onMounted, ref, watch } from 'vue'
import type { EChartsOption } from 'echarts'
import { VChart } from './echarts'
import { loadMap, mapName } from './InkMap/geoLoader'
import { inkMapPalette } from '@/styles/tokens'
import LoadingBlock from '@/components/ink/LoadingBlock.vue'

const props = defineProps<{
  adcode: number
  location: [number, number]
  title: string
  height?: number
}>()

const loading = ref(true)
const readyName = ref('')

// 区县条目取所属市边界，地市级取自身，统一展示“条目在市域中的位置”
const geoAdcode = computed(() => {
  const s = String(props.adcode)
  return s.endsWith('00') ? props.adcode : Number(s.slice(0, 4) + '00')
})

async function ensureMap() {
  loading.value = true
  try {
    await loadMap(geoAdcode.value)
    readyName.value = mapName(geoAdcode.value)
  } finally {
    loading.value = false
  }
}

onMounted(ensureMap)
watch(geoAdcode, ensureMap)

const option = computed<EChartsOption>(() => {
  if (!readyName.value) return {}
  return {
    tooltip: {
      ...inkTooltip,
      formatter: () => props.title,
    },
    geo: {
      map: readyName.value,
      roam: false,
      zoom: 1.05,
      layoutCenter: ['50%', '50%'],
      layoutSize: '100%',
      label: { show: false },
      itemStyle: {
        areaColor: 'rgba(74,166,148,0.22)',
        borderColor: inkMapPalette.border,
        borderWidth: 1.2,
        shadowColor: 'rgba(31,85,122,0.35)',
        shadowBlur: 12,
      },
      emphasis: {
        label: { show: false },
        itemStyle: { areaColor: 'rgba(47,109,150,0.32)' },
      },
    },
    series: [
      {
        name: '条目位置',
        type: 'effectScatter',
        coordinateSystem: 'geo',
        rippleEffect: { brushType: 'stroke', scale: 3.2 },
        symbolSize: 13,
        itemStyle: { color: inkMapPalette.marker },
        z: 5,
        data: [{ name: props.title, value: props.location }],
      },
    ],
  } as EChartsOption
})

const inkTooltip = {
  backgroundColor: inkMapPalette.tooltipBg,
  borderColor: inkMapPalette.tooltipBorder,
  textStyle: { color: inkMapPalette.text, fontSize: 13 },
}
</script>

<template>
  <div class="mini-map" :style="{ height: `${height ?? 240}px` }">
    <div class="mini-map__texture" />
    <VChart v-if="readyName" class="mini-map__chart" :option="option" autoresize />
    <LoadingBlock v-if="loading" text="地图加载中…" />
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;

.mini-map {
  position: relative;
  border-radius: $radius-base;
  overflow: hidden;
  border: 1px solid $color-paper-300;
  background: $color-paper-50;

  &__texture {
    position: absolute;
    inset: 0;
    background:
      radial-gradient(260px 160px at 20% 20%, rgba(125, 170, 200, 0.14), transparent 70%),
      linear-gradient(180deg, #fdfbf5 0%, #f6efe0 100%);
  }

  &__chart {
    position: absolute;
    inset: 0;
    z-index: 1;
  }
}
</style>
