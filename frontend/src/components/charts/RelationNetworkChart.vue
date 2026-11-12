<script setup lang="ts">
// 续写关系网：中心社区节点 + 六地市协作节点，环形布局保证渲染确定
import { computed } from 'vue'
import type { EChartsOption } from 'echarts'
import { VChart } from './chartEcharts'
import { chartSeries, inkMapPalette } from '@/styles/tokens'
import type { RelationNetwork } from '@/types'

const props = defineProps<{ data: RelationNetwork }>()

const option = computed<EChartsOption>(() => {
  const centerName = props.data.center.name.replace('\n', '')
  // layout:'none' 用显式坐标，保证中心节点真正居中、六节点环绕
  const nodes = [
    {
      id: 'center',
      name: centerName,
      x: 500,
      y: 500,
      symbolSize: 64,
      itemStyle: { color: chartSeries[0] },
      label: { color: '#fff', fontSize: 11, fontWeight: 600, lineHeight: 15 },
    },
    ...props.data.nodes.map((n, i) => {
      const angle = (Math.PI * 2 * i) / props.data.nodes.length - Math.PI / 2
      return {
        id: `n${i}`,
        name: `${n.name}\n${n.value}`,
        x: 500 + Math.cos(angle) * 300,
        y: 500 + Math.sin(angle) * 300,
        symbolSize: 46,
        itemStyle: { color: chartSeries[(i + 1) % chartSeries.length] },
        label: { color: '#2c3e48', fontSize: 10, lineHeight: 14 },
      }
    }),
  ]
  const links = props.data.nodes.map((_, i) => ({ source: 'center', target: `n${i}` }))
  return {
    tooltip: {
      backgroundColor: inkMapPalette.tooltipBg,
      borderColor: inkMapPalette.tooltipBorder,
      textStyle: { color: inkMapPalette.text, fontSize: 12 },
      formatter: (p: { dataType?: string; name?: string }) =>
        p.dataType === 'node' ? (p.name ?? '').replace('\n', ' · ') : '续写协作',
    },
    series: [
      {
        type: 'graph',
        layout: 'none',
        roam: false,
        lineStyle: { color: '#adcbdf', width: 1.4, curveness: 0.12, type: 'dashed' },
        emphasis: { focus: 'adjacency', lineStyle: { width: 2.4, color: chartSeries[0] } },
        label: { show: true, position: 'bottom', distance: 6 },
        data: nodes,
        links,
      },
    ],
  } as EChartsOption
})
</script>

<template>
  <VChart class="chart" :option="option" autoresize />
</template>

<style scoped>
.chart {
  height: 300px;
  width: 100%;
}
</style>
