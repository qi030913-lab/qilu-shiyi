<script setup lang="ts">
// 学生成长曲线：参与学生数 / 作品发布数 / 累计浏览量 三条水墨折线
import { computed } from 'vue'
import type { EChartsOption } from 'echarts'
import { VChart } from './chartEcharts'
import { chartSeries, fontFamily, inkMapPalette } from '@/styles/tokens'
import type { GrowthCurve } from '@/types'

const props = defineProps<{ data: GrowthCurve }>()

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
        right: 0,
        itemWidth: 10,
        itemHeight: 10,
        textStyle: { color: '#5a6d76', fontSize: 11, fontFamily: fontFamily.sans },
      },
      grid: { left: 44, right: 16, top: 38, bottom: 28 },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: props.data.months,
        axisLine: { lineStyle: { color: '#e9dfc6' } },
        axisTick: { show: false },
        axisLabel: { color: '#788991', fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: 'rgba(28,43,51,0.08)', type: 'dashed' } },
        axisLabel: { color: '#9aabb2', fontSize: 11 },
      },
      series: [
        {
          name: '参与学生数',
          type: 'line',
          smooth: true,
          symbolSize: 7,
          lineStyle: { width: 2.5, color: chartSeries[0] },
          itemStyle: { color: chartSeries[0] },
          areaStyle: { color: 'rgba(47,109,150,0.08)' },
          data: props.data.students,
        },
        {
          name: '作品发布数',
          type: 'line',
          smooth: true,
          symbolSize: 7,
          lineStyle: { width: 2.5, color: chartSeries[1] },
          itemStyle: { color: chartSeries[1] },
          data: props.data.works,
        },
        {
          name: '累计浏览量（×1000）',
          type: 'line',
          smooth: true,
          symbolSize: 7,
          lineStyle: { width: 2.5, color: chartSeries[2] },
          itemStyle: { color: chartSeries[2] },
          data: props.data.views,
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
  height: 280px;
  width: 100%;
}
</style>
