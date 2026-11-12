<script setup lang="ts">
// 课程来源分布环图：中心显示作品总数，右侧图例带数值与占比
import { computed } from 'vue'
import type { EChartsOption } from 'echarts'
import { VChart } from './chartEcharts'
import { chartSeries, fontFamily, inkMapPalette } from '@/styles/tokens'
import type { ChartSlice } from '@/types'

const props = defineProps<{ data: ChartSlice[]; total: number }>()

const option = computed<EChartsOption>(
  () =>
    ({
      tooltip: {
        trigger: 'item',
        backgroundColor: inkMapPalette.tooltipBg,
        borderColor: inkMapPalette.tooltipBorder,
        textStyle: { color: inkMapPalette.text, fontSize: 12 },
        formatter: '{b}：{c} 件（{d}%）',
      },
      legend: {
        orient: 'vertical',
        right: 0,
        top: 'middle',
        icon: 'circle',
        itemWidth: 9,
        itemHeight: 9,
        itemGap: 12,
        textStyle: { color: '#5a6d76', fontSize: 12, fontFamily: fontFamily.sans },
        formatter: (name: string) => {
          const item = props.data.find((d) => d.name === name)
          return item ? `${name}  ${item.value}` : name
        },
      },
      series: [
        {
          name: '课程来源',
          type: 'pie',
          radius: ['52%', '74%'],
          center: ['32%', '50%'],
          avoidLabelOverlap: true,
          label: { show: false },
          itemStyle: { borderColor: '#fffefb', borderWidth: 2 },
          color: chartSeries,
          data: props.data,
        },
      ],
      graphic: [
        {
          type: 'text',
          left: '32%',
          top: '44%',
          style: {
            text: String(props.total),
            textAlign: 'center',
            fill: '#1f557a',
            fontSize: 22,
            fontWeight: 700,
            fontFamily: fontFamily.song,
          },
        },
        {
          type: 'text',
          left: '32%',
          top: '56%',
          style: {
            text: '作品总数',
            textAlign: 'center',
            fill: '#788991',
            fontSize: 11,
          },
        },
      ],
    }) as EChartsOption,
)
</script>

<template>
  <VChart class="chart" :option="option" autoresize />
</template>

<style scoped>
.chart {
  height: 260px;
  width: 100%;
}
</style>
