<script setup lang="ts">
// 工作台首页：功能卡（待办/规模七卡）+ 待审核速览（review-row）+ 近 14 日使用曲线
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import type { EChartsOption } from 'echarts'
import { VChart } from '@/components/charts/chartEcharts'
import InkIcon from '@/components/common/InkIcon.vue'
import { getWorkspaceSummary, getReviewTasks, getUsageCurve } from '@/api/workspace'
import { chartSeries, inkMapPalette } from '@/styles/tokens'
import { formatDateTime } from '@/utils/format'
import { pillClass, reviewStatusMap, reviewTargetMap, statusOf } from './status-maps'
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
    { key: 'pendingComments', label: '待审评论', value: s?.pendingComments ?? 0, icon: 'chat', tone: 'sand', to: '/workspace/curation' },
    { key: 'students', label: '在校学生', value: s?.students ?? 0, icon: 'users', tone: 'jade', to: '/workspace/classes' },
    { key: 'classes', label: '带班数量', value: s?.classes ?? 0, icon: 'school', tone: 'jade', to: '/workspace/classes' },
    { key: 'visibleEntries', label: '可见条目', value: s?.visibleEntries ?? 0, icon: 'book', tone: 'blue', to: '/workspace/entries' },
    { key: 'visibleWorks', label: '可见作品', value: s?.visibleWorks ?? 0, icon: 'image', tone: 'primary', to: '/workspace/works' },
  ]
})

// 提交时间拆 日期/时分 两行（对照参考 review-col--time）
function splitTime(iso: string): [string, string] {
  const [d, t] = formatDateTime(iso).split(' ')
  return [d, t ?? '']
}

const usageOption = computed<EChartsOption>(
  () =>
    ({
      tooltip: {
        trigger: 'axis',
        backgroundColor: inkMapPalette.tooltipBg,
        borderColor: inkMapPalette.tooltipBorder,
        textStyle: { color: inkMapPalette.text, fontSize: 12 },
      },
      legend: { top: 0, left: 'center', itemWidth: 10, itemHeight: 10, textStyle: { fontSize: 11, color: '#5a6d76' } },
      grid: { left: 44, right: 44, top: 56, bottom: 28 },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: usage.value.map((p) => p.date.slice(5)),
        axisLine: { lineStyle: { color: '#d6e0e6' } },
        axisTick: { show: false },
        axisLabel: { color: '#9aabb2', fontSize: 10.5 },
      },
      yAxis: [
        {
          type: 'value',
          name: '活跃',
          splitLine: { lineStyle: { color: 'rgba(28,43,51,0.1)', type: 'dashed' } },
          axisLabel: { color: '#9aabb2', fontSize: 10.5 },
        },
        {
          type: 'value',
          name: '浏览',
          splitLine: { show: false },
          axisLabel: { color: '#9aabb2', fontSize: 10.5 },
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
          areaStyle: { color: 'rgba(47,109,150,0.12)' },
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
  <div v-ink-loading="loading" class="ws-dashboard">
    <header class="ws-page-head">
      <div>
        <h2 class="ws-page-head__title">工作台首页</h2>
        <p class="ws-page-head__desc">待办事项与平台运行概况一览，数据随审核动作实时更新。</p>
      </div>
    </header>

    <!-- 功能卡（teacher.css func-grid / func-card） -->
    <section class="func-grid">
      <button
        v-for="card in statCards"
        :key="card.key"
        :class="['func-card', `tone-${card.tone}`]"
        type="button"
        @click="router.push(card.to)"
      >
        <span class="func-card__ico"><InkIcon :name="card.icon" :size="23" /></span>
        <span class="func-card__txt">
          <b>{{ card.value }}</b>
          <small>{{ card.label }}</small>
        </span>
      </button>
    </section>

    <div class="dash-cols">
      <!-- 待审核速览（teacher.css review-table） -->
      <section class="panel">
        <div class="panel__head">
          <h2 class="panel__bare-title">待审核速览</h2>
          <RouterLink to="/workspace/curation" class="panel__more">
            查看全部
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6" /></svg>
          </RouterLink>
        </div>
        <div class="review-table">
          <div class="review-row review-row--head">
            <span>条目信息</span><span>提交学生</span><span>提交时间</span><span>状态</span>
          </div>
          <div v-for="row in pendingTasks" :key="row.id" class="review-row">
            <div class="review-entry">
              <b>{{ row.targetTitle }}</b>
              <small>{{ statusOf(reviewTargetMap, row.targetType).label }} · #{{ row.id }}</small>
              <small class="review-entry__meta">{{ row.submittedByName }} · {{ formatDateTime(row.createdAt) }}</small>
            </div>
            <span class="review-col"><b>{{ row.submittedByName }}</b></span>
            <span class="review-col review-col--time">
              <b>{{ splitTime(row.createdAt)[0] }}</b>
              <small>{{ splitTime(row.createdAt)[1] }}</small>
            </span>
            <span>
              <span
                class="status-pill"
                :class="pillClass(statusOf(reviewStatusMap, row.status).type)"
              >{{ statusOf(reviewStatusMap, row.status).label }}</span>
            </span>
          </div>
          <p v-if="!pendingTasks.length" class="ws-empty-text">暂无待办，去喝杯茶吧</p>
        </div>
      </section>

      <!-- 使用曲线（board-cell 口径） -->
      <section class="panel">
        <div class="panel__head">
          <h2 class="panel__bare-title">近 14 日平台使用曲线</h2>
        </div>
        <VChart class="usage-chart" :option="usageOption" autoresize />
      </section>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;
@use './workspace-shared' as *;

.dash-cols {
  display: grid;
  grid-template-columns: 1.55fr 1.25fr;
  gap: 18px;
  // 两卡等高：grid 默认 stretch，面板纵向 flex 让曲线图撑满剩余高度
  align-items: stretch;

  .panel {
    display: flex;
    flex-direction: column;
  }
}

.usage-chart {
  flex: 1;
  min-height: 260px;
  width: 100%;
}

@media (max-width: 1360px) {
  .dash-cols { grid-template-columns: 1fr; }
}

@include respond-to(tablet) {
  .dash-cols { gap: 12px; }
  .usage-chart { min-height: 220px; }
}
</style>