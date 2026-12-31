<script setup lang="ts">
// 课程来源分布：左环图（中心作品总数）+ 右图例（名称/数值/占比），对齐静态高保真版 works.css course-box
import { computed } from 'vue'
import type { EChartsOption } from 'echarts'
import { VChart } from './chartEcharts'
import { fontFamily, inkMapPalette } from '@/styles/tokens'
import type { ChartSlice } from '@/types'

const props = defineProps<{ data: ChartSlice[]; total: number }>()

// 原型课程环图专用色序（蓝青交替 + 灰收尾）
const courseColors = ['#2f6d96', '#7daac8', '#358a7a', '#74c0b0', '#4d88ae', '#9aabb2']

const percentOf = (value: number) => (props.total > 0 ? Math.round((value / props.total) * 100) : 0)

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
      title: {
        text: props.total.toLocaleString('en-US'),
        subtext: '作品总数',
        left: 'center',
        top: 'center',
        textStyle: { fontSize: 21, fontWeight: 800, color: '#1a4563', fontFamily: fontFamily.sans },
        subtextStyle: { fontSize: 11.5, color: '#788991' },
        itemGap: 2,
      },
      series: [
        {
          name: '课程来源',
          type: 'pie',
          radius: ['50%', '74%'],
          avoidLabelOverlap: true,
          label: { show: false },
          labelLine: { show: false },
          itemStyle: { borderColor: '#fffefb', borderWidth: 2 },
          color: courseColors,
          data: props.data,
        },
      ],
    }) as EChartsOption,
)
</script>

<template>
  <div class="course-box">
    <VChart class="course-chart" :option="option" autoresize />
    <ul class="course-legend">
      <li v-for="(c, i) in data" :key="c.name">
        <i :style="{ background: courseColors[i % courseColors.length] }"></i>
        {{ c.name }}
        <b>{{ c.value }}</b>
        <small>{{ percentOf(c.value) }}%</small>
      </li>
    </ul>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.course-box {
  display: flex;
  align-items: center;
  gap: 14px;
}
.course-chart {
  flex: none;
  width: 176px;
  height: 176px;
}
.course-legend {
  flex: 1;
  min-width: 0;
  display: grid;
  gap: 8px;

  li {
    display: flex;
    align-items: center;
    gap: 7px;
    font-size: 12px;
    color: $color-ink-700;
    white-space: nowrap;
  }
  i {
    flex: none;
    width: 9px;
    height: 9px;
    border-radius: 50%;
  }
  b {
    margin-left: auto;
    font-weight: 800;
    color: $color-ink-900;
    white-space: nowrap;
  }
  small {
    width: 38px;
    text-align: right;
    color: $color-ink-400;
    white-space: nowrap;
  }
}

@media (max-width: 1280px) {
  .course-box { flex-direction: column; gap: 10px; }
  .course-chart { width: 158px; height: 158px; }
  .course-legend {
    width: 100%;
    grid-template-columns: 1fr 1fr;
    gap: 7px 12px;
  }
}

@include respond-to(tablet) {
  .course-box { flex-direction: column; gap: 8px; }
  .course-chart { width: 112px; height: 112px; }
  .course-legend {
    width: 100%;
    grid-template-columns: 1fr;
    gap: 4px;

    li { font-size: 10.5px; gap: 5px; }
    small { width: 32px; }
  }
}
</style>