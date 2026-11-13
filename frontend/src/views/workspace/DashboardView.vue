<script setup lang="ts">
// 工作台首页：待办/规模七卡 + 待审核速览 + 近 14 日使用曲线
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import type { EChartsOption } from 'echarts'
import { VChart } from '@/components/charts/chartEcharts'
import InkIcon from '@/components/common/InkIcon.vue'
import { getWorkspaceSummary, getReviewTasks, getUsageCurve } from '@/api/workspace'
import { chartSeries, inkMapPalette } from '@/styles/tokens'
import { formatDateTime } from '@/utils/format'
import { reviewStatusMap, reviewTargetMap, statusOf } from './status-maps'
import type { DashboardSummary, ReviewTask, UsagePoint } from '@/types'

const router = useRouter()
const loading = ref(true)
const summary = ref<DashboardSummary | null>(null)
const pendingTasks = ref<ReviewTask[]>([])
const usage = ref<UsagePoint[]>([])

const statCards = computed(() => {
  const s = summary.value
  return [
    { key: 'pendingReviews', label: '待审核投稿', value: s?.pendingReviews ?? 0, icon: 'shield', tone: 'cinnabar', to: '/workspace/curation' },
    { key: 'pendingClaims', label: '待审批认领', value: s?.pendingClaims ?? 0, icon: 'gem', tone: 'ochre', to: '/workspace/curation' },
    { key: 'pendingComments', label: '待审评论', value: s?.pendingComments ?? 0, icon: 'chat', tone: 'ochre', to: '/workspace/curation' },
    { key: 'students', label: '在校学生', value: s?.students ?? 0, icon: 'users', tone: 'jade', to: '/workspace/classes' },
    { key: 'classes', label: '带班数量', value: s?.classes ?? 0, icon: 'school', tone: 'jade', to: '/workspace/classes' },
    { key: 'visibleEntries', label: '可见条目', value: s?.visibleEntries ?? 0, icon: 'book', tone: '', to: '/workspace/entries' },
    { key: 'visibleWorks', label: '可见作品', value: s?.visibleWorks ?? 0, icon: 'image', tone: '', to: '/workspace/works' },
  ]
})

const usageOption = computed<EChartsOption>(
  () =>
    ({
      tooltip: {
        trigger: 'axis',
        backgroundColor: inkMapPalette.tooltipBg,
        borderColor: inkMapPalette.tooltipBorder,
        textStyle: { color: inkMapPalette.text, fontSize: 12 },
      },
      legend: { top: 0, right: 0, itemWidth: 10, itemHeight: 10, textStyle: { fontSize: 11, color: '#5a6d76' } },
      grid: { left: 44, right: 44, top: 38, bottom: 28 },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: usage.value.map((p) => p.date.slice(5)),
        axisLine: { lineStyle: { color: '#e9dfc6' } },
        axisTick: { show: false },
        axisLabel: { color: '#788991', fontSize: 11 },
      },
      yAxis: [
        {
          type: 'value',
          name: '活跃',
          splitLine: { lineStyle: { color: 'rgba(28,43,51,0.08)', type: 'dashed' } },
          axisLabel: { color: '#9aabb2', fontSize: 11 },
        },
        {
          type: 'value',
          name: '浏览',
          splitLine: { show: false },
          axisLabel: { color: '#9aabb2', fontSize: 11 },
        },
      ],
      series: [
        {
          name: '活跃用户',
          type: 'line',
          smooth: true,
          symbolSize: 6,
          lineStyle: { width: 2.5, color: chartSeries[0] },
          itemStyle: { color: chartSeries[0] },
          areaStyle: { color: 'rgba(47,109,150,0.08)' },
          data: usage.value.map((p) => p.activeUsers),
        },
        {
          name: 'AI 提问',
          type: 'line',
          smooth: true,
          symbolSize: 6,
          lineStyle: { width: 2, color: chartSeries[1] },
          itemStyle: { color: chartSeries[1] },
          data: usage.value.map((p) => p.asks),
        },
        {
          name: '浏览量',
          type: 'line',
          yAxisIndex: 1,
          smooth: true,
          symbolSize: 6,
          lineStyle: { width: 2, color: chartSeries[3] },
          itemStyle: { color: chartSeries[3] },
          data: usage.value.map((p) => p.views),
        },
      ],
    }) as EChartsOption,
)

onMounted(async () => {
  try {
    const [summaryResp, tasksResp, usageResp] = await Promise.all([
      getWorkspaceSummary(),
      getReviewTasks({ page: 1, pageSize: 5, status: 'pending' }),
      getUsageCurve(14),
    ])
    summary.value = summaryResp
    pendingTasks.value = tasksResp.items
    usage.value = usageResp
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div v-loading="loading" class="ws-dashboard">
    <header class="ws-page-head">
      <div>
        <h2 class="ws-page-head__title">工作台首页</h2>
        <p class="ws-page-head__desc">待办事项与平台运行概况一览，数据随审核动作实时更新。</p>
      </div>
    </header>

    <section class="ws-stat-grid">
      <button
        v-for="card in statCards"
        :key="card.key"
        class="ws-stat-card"
        type="button"
        @click="router.push(card.to)"
      >
        <span class="ws-stat-card__top">
          <span :class="['ws-stat-card__icon', card.tone && `ws-stat-card__icon--${card.tone}`]">
            <InkIcon :name="card.icon" :size="19" />
          </span>
        </span>
        <strong class="ws-stat-card__value">{{ card.value }}</strong>
        <p class="ws-stat-card__label">{{ card.label }}</p>
      </button>
    </section>

    <div class="ws-chart-grid">
      <el-card class="ws-chart-card" shadow="never">
        <template #header>待审核速览（最近 5 条）</template>
        <el-table :data="pendingTasks" size="small" :empty-text="'暂无待办，去喝杯茶吧'">
          <el-table-column label="对象" min-width="200">
            <template #default="{ row }">
              <p class="cell-title">{{ row.targetTitle }}</p>
              <el-tag size="small" :type="statusOf(reviewTargetMap, row.targetType).type">
                {{ statusOf(reviewTargetMap, row.targetType).label }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="submittedByName" label="提交人" width="100" />
          <el-table-column label="状态" width="96">
            <template #default="{ row }">
              <el-tag size="small" :type="statusOf(reviewStatusMap, row.status).type">
                {{ statusOf(reviewStatusMap, row.status).label }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="提交时间" width="110">
            <template #default="{ row }">
              {{ formatDateTime(row.createdAt) }}
            </template>
          </el-table-column>
        </el-table>
        <div class="card-foot">
          <el-button text type="primary" @click="router.push('/workspace/curation')">
            前往策展审核 →
          </el-button>
        </div>
      </el-card>

      <el-card class="ws-chart-card" shadow="never">
        <template #header>近 14 日平台使用曲线</template>
        <VChart class="usage-chart" :option="usageOption" autoresize />
      </el-card>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use './workspace-shared' as *;

.cell-title {
  font-size: $fs-sm;
  color: $color-ink-800;
  margin-bottom: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.usage-chart {
  height: 300px;
  width: 100%;
}

.card-foot {
  display: flex;
  justify-content: flex-end;
  margin-top: $sp-2;
}
</style>
