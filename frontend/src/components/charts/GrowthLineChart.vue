<script setup lang="ts">
// 学生成长曲线：参与学生数 / 作品发布数 / 累计浏览量 三条折线（对齐静态高保真版 works.js initGrowth）
import { computed } from 'vue'
import type { EChartsOption } from 'echarts'
import { VChart } from './chartEcharts'
import { chartSeries, fontFamily, inkMapPalette } from '@/styles/tokens'
import type { GrowthCurve } from '@/types'

const props = defineProps<{ data: GrowthCurve }>()

// 末端数值标签：白字 + 序列色底小胶囊（对照原型 892 / 426 / 1280 末端签）
const endTag = (color: string) => ({
  show: true,
  formatter: (p: { value: number }) => Number(p.value).toLocaleString('en-US'),
  color: '#fff',
  fontSize: 11,
  fontWeight: 800 as const,
  backgroundColor: color,
  borderRadius: 5,
  padding: [4, 7] as [number, number],
})

const option = computed<EChartsOption>(
  () =>
    ({
      tooltip: {
        trigger: 'axis',
        backgroundColor: inkMapPalette.tooltipBg,
        borderColor: inkMapPalette.tooltipBorder,
        textStyle: { color: inkMapPalette.text, fontSize: 12 },
      },
      legend: {
        top: 0,
        left: 'center',
        itemWidth: 10,
        itemHeight: 10,
        icon: 'circle',
        textStyle: { color: '#5a6d76', fontSize: 11, fontFamily: fontFamily.sans },
      },
      grid: { left: 44, right: 52, top: 42, bottom: 28 },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: props.data.months,
        axisLine: { lineStyle: { color: '#d6e0e6' } },
        axisTick: { show: false },
        axisLabel: { color: '#788991', fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        min: 0,
        splitLine: { lineStyle: { color: 'rgba(28,43,51,0.1)', type: 'dashed' } },
        axisLabel: { color: '#9aabb2', fontSize: 11 },
      },
      series: [
        {
          name: '参与学生数',
          type: 'line',
          smooth: false,
          symbol: 'circle',
          symbolSize: 7,
          lineStyle: { width: 2.5, color: chartSeries[0] },
          itemStyle: { color: chartSeries[0] },
          endLabel: endTag(chartSeries[0]),
          data: props.data.students,
        },
        {
          name: '作品发布数',
          type: 'line',
          smooth: false,
          symbol: 'circle',
          symbolSize: 7,
          lineStyle: { width: 2.5, color: chartSeries[1] },
          itemStyle: { color: chartSeries[1] },
          endLabel: endTag(chartSeries[1]),
          data: props.data.works,
        },
        {
          name: '累计浏览量（×1000）',
          type: 'line',
          smooth: false,
          symbol: 'circle',
          symbolSize: 7,
          lineStyle: { width: 2.5, color: chartSeries[2] },
          itemStyle: { color: chartSeries[2] },
          endLabel: endTag(chartSeries[2]),
          data: props.data.views,
        },
      ],
    }) as EChartsOption,
)
</script>

<template>
  <VChart class="growth-chart" :option="option" autoresize />
</template>

<style scoped>
.growth-chart {
  height: 268px;
  width: 100%;
}
@media (max-width: 860px) {
  .growth-chart {
    height: 168px;
  }
}
</style>