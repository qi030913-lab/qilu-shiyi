<script setup lang="ts">
// 教学数据：使用曲线/提问词云/难点 TOP5/提交饼图/质量柱图/学习画像/关注名单（看板 7 图口径）
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import type { EChartsOption } from 'echarts'
import { VChart } from '@/components/charts/chartEcharts'
import {
  addWatchlist,
  getClasses,
  getClassStudents,
  getDifficultTopics,
  getLearningProfile,
  getQualityDistribution,
  getSubmitTypes,
  getUsageCurve,
  getWatchlist,
  getWordCloud,
  resolveWatchlist,
} from '@/api/workspace'
import { chartSeries, fontFamily, inkMapPalette } from '@/styles/tokens'
import { formatDateTime } from '@/utils/format'
import { statusOf, watchLevelMap } from './status-maps'
import type {
  ChartSlice,
  ClassInfo,
  DifficultTopic,
  LearningProfile,
  StudentBrief,
  UsagePoint,
  WatchLevel,
  WatchlistItem,
  WordTerm,
} from '@/types'

const route = useRoute()
const loading = ref(true)

const usage = ref<UsagePoint[]>([])
const words = ref<WordTerm[]>([])
const difficult = ref<DifficultTopic[]>([])
const submitTypes = ref<ChartSlice[]>([])
const quality = ref<ChartSlice[]>([])
const watchlist = ref<WatchlistItem[]>([])

const baseTooltip = {
  backgroundColor: inkMapPalette.tooltipBg,
  borderColor: inkMapPalette.tooltipBorder,
  textStyle: { color: inkMapPalette.text, fontSize: 12 },
}
const axisStyle = {
  axisLine: { lineStyle: { color: '#e9dfc6' } },
  axisTick: { show: false },
  axisLabel: { color: '#788991', fontSize: 11 },
}

// 1. 使用曲线（双轴：浏览量量级独立）
const usageOption = computed<EChartsOption>(
  () =>
    ({
      tooltip: { trigger: 'axis', ...baseTooltip },
      legend: { top: 0, right: 0, itemWidth: 10, itemHeight: 10, textStyle: { fontSize: 11, color: '#5a6d76' } },
      grid: { left: 48, right: 56, top: 38, bottom: 28 },
      xAxis: { type: 'category', boundaryGap: false, data: usage.value.map((p) => p.date.slice(5)), ...axisStyle },
      yAxis: [
        { type: 'value', splitLine: { lineStyle: { color: 'rgba(28,43,51,0.08)', type: 'dashed' } }, axisLabel: { color: '#9aabb2', fontSize: 11 } },
        { type: 'value', splitLine: { show: false }, axisLabel: { color: '#9aabb2', fontSize: 11 } },
      ],
      series: [
        { name: '活跃用户', type: 'line', smooth: true, symbolSize: 6, lineStyle: { width: 2.5, color: chartSeries[0] }, itemStyle: { color: chartSeries[0] }, areaStyle: { color: 'rgba(47,109,150,0.08)' }, data: usage.value.map((p) => p.activeUsers) },
        { name: 'AI 提问', type: 'line', smooth: true, symbolSize: 6, lineStyle: { width: 2, color: chartSeries[1] }, itemStyle: { color: chartSeries[1] }, data: usage.value.map((p) => p.asks) },
        { name: '搜索次数', type: 'line', smooth: true, symbolSize: 6, lineStyle: { width: 2, color: chartSeries[2] }, itemStyle: { color: chartSeries[2] }, data: usage.value.map((p) => p.searches) },
        { name: '浏览量', type: 'line', yAxisIndex: 1, smooth: true, symbolSize: 6, lineStyle: { width: 2, color: chartSeries[3] }, itemStyle: { color: chartSeries[3] }, data: usage.value.map((p) => p.views) },
      ],
    }) as EChartsOption,
)

// 2. 词云：无 echarts-wordcloud 依赖，按热度映射字号的标签云
const wordTags = computed(() => {
  const max = Math.max(...words.value.map((w) => w.value), 1)
  return words.value.map((w) => ({
    ...w,
    fontSize: 14 + Math.round((w.value / max) * 18),
  }))
})

// 3. 高频难点：横向柱图
const difficultOption = computed<EChartsOption>(
  () =>
    ({
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, ...baseTooltip },
      grid: { left: 8, right: 36, top: 10, bottom: 10, containLabel: true },
      xAxis: { type: 'value', splitLine: { lineStyle: { color: 'rgba(28,43,51,0.08)', type: 'dashed' } }, axisLabel: { color: '#9aabb2', fontSize: 11 } },
      yAxis: { type: 'category', inverse: true, data: difficult.value.map((d) => d.topic), ...axisStyle, axisLabel: { color: '#5a6d76', fontSize: 11, width: 160, overflow: 'truncate' } },
      series: [
        {
          type: 'bar',
          barWidth: 14,
          itemStyle: { color: chartSeries[0], borderRadius: [0, 7, 7, 0] },
          label: { show: true, position: 'right', color: '#5a6d76', fontSize: 11 },
          data: difficult.value.map((d) => d.heat),
        },
      ],
    }) as EChartsOption,
)

// 4. 提交行为环图
const submitTotal = computed(() => submitTypes.value.reduce((sum, s) => sum + s.value, 0))
const submitOption = computed<EChartsOption>(
  () =>
    ({
      tooltip: { trigger: 'item', formatter: '{b}：{c} 件（{d}%）', ...baseTooltip },
      legend: { orient: 'vertical', right: 0, top: 'middle', icon: 'circle', itemWidth: 9, itemHeight: 9, textStyle: { color: '#5a6d76', fontSize: 12, fontFamily: fontFamily.sans } },
      series: [
        {
          name: '提交类型',
          type: 'pie',
          radius: ['52%', '74%'],
          center: ['34%', '50%'],
          label: { show: false },
          itemStyle: { borderColor: '#fffefb', borderWidth: 2 },
          color: chartSeries,
          data: submitTypes.value,
        },
      ],
    }) as EChartsOption,
)

// 5. 质量分布柱图
const qualityOption = computed<EChartsOption>(
  () =>
    ({
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, ...baseTooltip },
      grid: { left: 8, right: 16, top: 24, bottom: 8, containLabel: true },
      xAxis: { type: 'category', data: quality.value.map((q) => q.name), ...axisStyle },
      yAxis: { type: 'value', splitLine: { lineStyle: { color: 'rgba(28,43,51,0.08)', type: 'dashed' } }, axisLabel: { color: '#9aabb2', fontSize: 11 } },
      series: [
        {
          type: 'bar',
          barWidth: 28,
          itemStyle: {
            borderRadius: [7, 7, 0, 0],
            color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: chartSeries[1] }, { offset: 1, color: chartSeries[4] }] },
          },
          label: { show: true, position: 'top', color: '#5a6d76', fontSize: 11 },
          data: quality.value.map((q) => q.value),
        },
      ],
    }) as EChartsOption,
)

// 6. 学习画像
const classes = ref<ClassInfo[]>([])
const classStudents = ref<StudentBrief[]>([])
const selectedClassId = ref<number>()
const selectedStudentId = ref<number>()
const profile = ref<LearningProfile | null>(null)
const profileLoading = ref(false)

const profileOption = computed<EChartsOption>(() => {
  const p = profile.value
  const data = p
    ? [
        { name: '浏览检索', value: p.viewRatio },
        { name: 'AI 提问', value: p.askRatio },
        { name: '投稿提交', value: p.submitRatio },
        { name: '互动认领', value: p.interactRatio },
      ]
    : []
  return {
    tooltip: { trigger: 'item', formatter: '{b}：{c}%', ...baseTooltip },
    legend: { bottom: 0, icon: 'circle', itemWidth: 9, itemHeight: 9, textStyle: { color: '#5a6d76', fontSize: 11 } },
    series: [
      {
        name: '学习画像',
        type: 'pie',
        radius: ['48%', '70%'],
        center: ['50%', '44%'],
        label: { show: false },
        itemStyle: { borderColor: '#fffefb', borderWidth: 2 },
        color: [chartSeries[0], chartSeries[1], chartSeries[2], chartSeries[3]],
        data,
      },
    ],
  } as EChartsOption
})

async function onClassChange(classId: number | undefined) {
  selectedStudentId.value = undefined
  profile.value = null
  classStudents.value = []
  if (!classId) return
  classStudents.value = await getClassStudents(classId)
}

async function loadProfile(studentId: number | undefined) {
  if (!studentId) {
    profile.value = null
    return
  }
  profileLoading.value = true
  try {
    profile.value = await getLearningProfile(studentId)
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '画像加载失败')
  } finally {
    profileLoading.value = false
  }
}

// 7. 关注名单
async function onResolve(row: WatchlistItem) {
  try {
    Object.assign(row, await resolveWatchlist(row.id))
    ElMessage.success('已解除关注')
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '操作失败')
  }
}

const dialogOpen = ref(false)
const dialogClassId = ref<number>()
const dialogStudents = ref<StudentBrief[]>([])
const dialogStudentId = ref<number>()
const dialogLevel = ref<WatchLevel>('warning')
const dialogReason = ref('')
const dialogSaving = ref(false)

async function openAddDialog() {
  dialogOpen.value = true
  dialogClassId.value = selectedClassId.value
  dialogStudentId.value = undefined
  dialogLevel.value = 'warning'
  dialogReason.value = ''
  if (dialogClassId.value) dialogStudents.value = await getClassStudents(dialogClassId.value)
}

async function onDialogClassChange(classId: number | undefined) {
  dialogStudentId.value = undefined
  dialogStudents.value = []
  if (classId) dialogStudents.value = await getClassStudents(classId)
}

async function submitWatchlist() {
  if (!dialogStudentId.value) {
    ElMessage.warning('请先选择学生')
    return
  }
  if (!dialogReason.value.trim()) {
    ElMessage.warning('请填写关注原因')
    return
  }
  dialogSaving.value = true
  try {
    const item = await addWatchlist({
      studentId: dialogStudentId.value,
      level: dialogLevel.value,
      reason: dialogReason.value.trim(),
    })
    watchlist.value.unshift(item)
    dialogOpen.value = false
    ElMessage.success('已加入关注名单')
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '操作失败')
  } finally {
    dialogSaving.value = false
  }
}

onMounted(async () => {
  try {
    const [usageResp, wordsResp, difficultResp, submitResp, qualityResp, watchResp, classResp] =
      await Promise.all([
        getUsageCurve(30),
        getWordCloud(30),
        getDifficultTopics(),
        getSubmitTypes(30),
        getQualityDistribution(30),
        getWatchlist(),
        getClasses(),
      ])
    usage.value = usageResp
    words.value = wordsResp
    difficult.value = difficultResp
    submitTypes.value = submitResp
    quality.value = qualityResp
    watchlist.value = watchResp
    classes.value = classResp

    // 从班级管理页带参跳入时自动定位学生画像
    const queryClass = Number(route.query.classId)
    const queryStudent = Number(route.query.studentId)
    if (queryClass && classResp.some((c) => c.id === queryClass)) {
      selectedClassId.value = queryClass
      await onClassChange(queryClass)
      if (queryStudent && classStudents.value.some((s) => s.id === queryStudent)) {
        selectedStudentId.value = queryStudent
        await loadProfile(queryStudent)
      }
    }
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div v-loading="loading">
    <header class="ws-page-head">
      <div>
        <h2 class="ws-page-head__title">教学数据</h2>
        <p class="ws-page-head__desc">基于平台日快照与学习行为流的七视图看板，辅助教师调整教学策略。</p>
      </div>
    </header>

    <el-card class="ws-chart-card span-2" shadow="never">
      <template #header>近 30 日平台使用曲线</template>
      <VChart class="chart-lg" :option="usageOption" autoresize />
    </el-card>

    <div class="ws-chart-grid">
      <el-card class="ws-chart-card" shadow="never">
        <template #header>提问词云（热度越高字号越大）</template>
        <div class="ws-word-cloud">
          <span
            v-for="tag in wordTags"
            :key="tag.name"
            class="ws-word-cloud__term"
            :style="{ fontSize: `${tag.fontSize}px` }"
            :title="`${tag.name}：${tag.value} 次`"
          >
            {{ tag.name }}
          </span>
        </div>
      </el-card>

      <el-card class="ws-chart-card" shadow="never">
        <template #header>提交行为分布（共 {{ submitTotal }} 件）</template>
        <VChart class="chart-md" :option="submitOption" autoresize />
      </el-card>

      <el-card class="ws-chart-card" shadow="never">
        <template #header>高频难点 TOP5</template>
        <VChart class="chart-md" :option="difficultOption" autoresize />
      </el-card>

      <el-card class="ws-chart-card" shadow="never">
        <template #header>提交质量分布</template>
        <VChart class="chart-md" :option="qualityOption" autoresize />
      </el-card>

      <el-card class="ws-chart-card" shadow="never">
        <template #header>学生学习画像</template>
        <div class="profile-picker">
          <el-select v-model="selectedClassId" placeholder="选择班级" filterable @change="onClassChange">
            <el-option v-for="c in classes" :key="c.id" :label="c.name" :value="c.id" />
          </el-select>
          <el-select
            v-model="selectedStudentId"
            placeholder="选择学生"
            filterable
            :disabled="!selectedClassId"
            @change="loadProfile"
          >
            <el-option v-for="s in classStudents" :key="s.id" :label="s.displayName" :value="s.id" />
          </el-select>
        </div>
        <div v-loading="profileLoading">
          <VChart v-if="profile" class="chart-md" :option="profileOption" autoresize />
          <el-empty v-else description="选择学生后查看四档学习画像" :image-size="80" />
          <el-descriptions v-if="profile" :column="2" size="small" border>
            <el-descriptions-item label="学生">{{ profile.studentName }}</el-descriptions-item>
            <el-descriptions-item label="数据口径">
              {{ profile.source === 'snapshot' ? '日快照' : '行为流实时' }}
            </el-descriptions-item>
            <el-descriptions-item label="行为总量">{{ profile.totalEvents }} 次</el-descriptions-item>
            <el-descriptions-item label="四档合计">
              {{ profile.viewRatio + profile.askRatio + profile.submitRatio + profile.interactRatio }}%
            </el-descriptions-item>
          </el-descriptions>
        </div>
      </el-card>

      <el-card class="ws-chart-card" shadow="never">
        <template #header>
          <div class="card-head-row">
            <span>需关注学生名单</span>
            <el-button size="small" type="primary" plain @click="openAddDialog">加入关注</el-button>
          </div>
        </template>
        <el-table :data="watchlist" size="small" row-key="id">
          <el-table-column prop="studentName" label="学生" width="90" />
          <el-table-column prop="className" label="班级" min-width="120" show-overflow-tooltip />
          <el-table-column label="级别" width="78">
            <template #default="{ row }">
              <el-tag size="small" :type="statusOf(watchLevelMap, row.level).type">
                {{ statusOf(watchLevelMap, row.level).label }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="reason" label="原因" min-width="160" show-overflow-tooltip />
          <el-table-column label="状态/时间" width="118">
            <template #default="{ row }">
              <p :class="['watch-state', { resolved: row.isResolved }]">
                {{ row.isResolved ? '已解除' : '关注中' }}
              </p>
              <p class="watch-time">{{ formatDateTime(row.createdAt) }}</p>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="80" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" size="small" :disabled="row.isResolved" @click="onResolve(row as WatchlistItem)">
                解除
              </el-button>
            </template>
          </el-table-column>
        </el-table>
      </el-card>
    </div>

    <!-- 加入关注对话框 -->
    <el-dialog v-model="dialogOpen" title="加入需关注名单" width="440px">
      <el-form label-position="top">
        <el-form-item label="班级">
          <el-select v-model="dialogClassId" placeholder="选择班级" filterable style="width: 100%" @change="onDialogClassChange">
            <el-option v-for="c in classes" :key="c.id" :label="c.name" :value="c.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="学生">
          <el-select v-model="dialogStudentId" placeholder="选择学生" filterable style="width: 100%">
            <el-option v-for="s in dialogStudents" :key="s.id" :label="s.displayName" :value="s.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="关注级别">
          <el-radio-group v-model="dialogLevel">
            <el-radio-button label="info">观察</el-radio-button>
            <el-radio-button label="warning">预警</el-radio-button>
            <el-radio-button label="danger">高危</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="关注原因">
          <el-input v-model="dialogReason" type="textarea" :rows="3" placeholder="例如：连续两周无学习事件" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogOpen = false">取消</el-button>
        <el-button type="primary" :loading="dialogSaving" @click="submitWatchlist">确认加入</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use './workspace-shared' as *;

.span-2 {
  margin-bottom: $sp-5;
}

.chart-lg {
  height: 320px;
  width: 100%;
}

.chart-md {
  height: 280px;
  width: 100%;
}

.profile-picker {
  display: flex;
  gap: $sp-3;
  margin-bottom: $sp-4;

  .el-select {
    flex: 1;
  }
}

.card-head-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.watch-state {
  font-size: $fs-sm;
  color: $color-cinnabar-500;

  &.resolved {
    color: $color-ink-400;
  }
}

.watch-time {
  font-size: $fs-xs;
  color: $color-ink-400;
}
</style>
