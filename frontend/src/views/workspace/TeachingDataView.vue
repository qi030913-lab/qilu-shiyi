<script setup lang="ts">
// 教学数据：使用曲线/提问词云/难点 TOP5/提交饼图/质量柱图/学习画像/关注名单（看板 7 图口径）
// 视觉对齐参考站 teacher.css board-grid / board-cell / hard-list / watch-list / profile-meta
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import type { EChartsOption } from 'echarts'
import { VChart } from '@/components/charts/chartEcharts'
import InkIcon from '@/components/common/InkIcon.vue'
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
import { chartSeries, inkMapPalette } from '@/styles/tokens'
import { formatDateTime } from '@/utils/format'
import { avatarTone, pillClass, statusOf, watchLevelMap } from './status-maps'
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
  axisLine: { lineStyle: { color: '#d6e0e6' } },
  axisTick: { show: false },
  axisLabel: { color: '#9aabb2', fontSize: 10.5 },
}

// 1. 使用曲线（双轴：浏览量量级独立）
const usageOption = computed<EChartsOption>(
  () =>
    ({
      tooltip: { trigger: 'axis', ...baseTooltip },
      legend: { top: 0, left: 'center', itemWidth: 10, itemHeight: 10, textStyle: { fontSize: 11, color: '#5a6d76' } },
      grid: { left: 48, right: 56, top: 56, bottom: 28 },
      xAxis: { type: 'category', boundaryGap: false, data: usage.value.map((p) => p.date.slice(5)), ...axisStyle },
      yAxis: [
        { type: 'value', splitLine: { lineStyle: { color: 'rgba(28,43,51,0.1)', type: 'dashed' } }, axisLabel: { color: '#9aabb2', fontSize: 10.5 } },
        { type: 'value', splitLine: { show: false }, axisLabel: { color: '#9aabb2', fontSize: 10.5 } },
      ],
      series: [
        { name: '活跃用户', type: 'line', smooth: true, symbolSize: 6, lineStyle: { width: 2.5, color: chartSeries[0] }, itemStyle: { color: chartSeries[0] }, areaStyle: { color: 'rgba(47,109,150,0.12)' }, data: usage.value.map((p) => p.activeUsers) },
        { name: 'AI 提问', type: 'line', smooth: true, symbolSize: 6, lineStyle: { width: 2, color: chartSeries[1] }, itemStyle: { color: chartSeries[1] }, data: usage.value.map((p) => p.asks) },
        { name: '搜索次数', type: 'line', smooth: true, symbolSize: 6, lineStyle: { width: 2, color: chartSeries[2] }, itemStyle: { color: chartSeries[2] }, data: usage.value.map((p) => p.searches) },
        { name: '浏览量', type: 'line', yAxisIndex: 1, smooth: true, symbolSize: 6, lineStyle: { width: 2, color: chartSeries[3] }, itemStyle: { color: chartSeries[3] }, data: usage.value.map((p) => p.views) },
      ],
    }) as EChartsOption,
)

// 2. 词云：热度映射字号 + 参考色板 + 微旋转（teacher.js renderWordCloud 口径）
const WORD_COLORS = ['#1f557a', '#358a7a', '#1a4563', '#2a6f62', '#8f6733', '#2f6d96', '#a93226', '#40535d', '#7a5ca8', '#b98a48']
const wordTags = computed(() => {
  const max = Math.max(...words.value.map((w) => w.value), 1)
  return words.value.map((w, i) => ({
    ...w,
    fontSize: 14 + Math.round((w.value / max) * 18),
    color: WORD_COLORS[i % WORD_COLORS.length],
    rotate: i % 3 === 0 ? -2 : i % 3 === 1 ? 1.5 : 0,
  }))
})

// 3. 提交行为环图（中心总数 + 底部百分比图例，对照 teacher.js initSubmitChart）
const submitTotal = computed(() => submitTypes.value.reduce((sum, s) => sum + s.value, 0))
const submitOption = computed<EChartsOption>(
  () =>
    ({
      tooltip: { trigger: 'item', formatter: '{b}：{c} 件（{d}%）', ...baseTooltip },
      title: {
        text: String(submitTotal.value),
        subtext: '总提交',
        left: 'center',
        top: '32%',
        textAlign: 'center',
        textStyle: { fontSize: 19, fontWeight: 800, color: '#1a4563' },
        subtextStyle: { fontSize: 10.5, color: '#788991' },
        itemGap: 2,
      },
      legend: {
        bottom: 0,
        left: 'center',
        icon: 'circle',
        itemWidth: 8,
        itemHeight: 8,
        itemGap: 7,
        textStyle: { fontSize: 10.5, color: '#5a6d76' },
        formatter: (name: string) => {
          const item = submitTypes.value.find((x) => x.name === name)
          const pct = submitTotal.value ? Math.round(((item?.value ?? 0) / submitTotal.value) * 100) : 0
          return `${name} ${pct}%`
        },
      },
      series: [
        {
          name: '提交类型',
          type: 'pie',
          radius: ['48%', '66%'],
          center: ['50%', '40%'],
          label: { show: false },
          labelLine: { show: false },
          itemStyle: { borderColor: '#fffefb', borderWidth: 2 },
          color: chartSeries,
          data: submitTypes.value,
        },
      ],
    }) as EChartsOption,
)

// 4. 质量分布柱图（参考逐柱配色 #7daac8/#2f6d96/#9aabb2/#c6d2da）
const QUALITY_COLORS = ['#7daac8', '#2f6d96', '#9aabb2', '#c6d2da']
const qualityOption = computed<EChartsOption>(
  () =>
    ({
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, ...baseTooltip },
      grid: { left: 8, right: 8, top: 26, bottom: 26, containLabel: true },
      xAxis: {
        type: 'category',
        data: quality.value.map((q) => q.name),
        axisTick: { show: false },
        axisLine: { lineStyle: { color: '#d6e0e6' } },
        axisLabel: { color: '#5a6d76', fontSize: 10, interval: 0 },
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: 'rgba(28,43,51,0.1)', type: 'dashed' } },
        axisLabel: { color: '#9aabb2', fontSize: 10.5 },
      },
      series: [
        {
          type: 'bar',
          barWidth: 22,
          data: quality.value.map((q, i) => ({
            value: q.value,
            itemStyle: { color: QUALITY_COLORS[i % QUALITY_COLORS.length], borderRadius: [4, 4, 0, 0] },
          })),
          label: { show: true, position: 'top', fontSize: 11, fontWeight: 800, color: '#40535d' },
        },
      ],
    }) as EChartsOption,
)

// 5. 学习画像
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

// 画像四档元数据（teacher.js renderProfileMeta 配色）
const profileMeta = computed(() => {
  const p = profile.value
  if (!p) return []
  return [
    { label: '浏览检索', value: p.viewRatio, color: '#2f6d96' },
    { label: 'AI 提问', value: p.askRatio, color: '#4aa694' },
    { label: '投稿提交', value: p.submitRatio, color: '#b98a48' },
    { label: '互动认领', value: p.interactRatio, color: '#c8402f' },
  ]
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

// 6. 关注名单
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
  <div v-ink-loading="loading">
    <header class="ws-page-head">
      <div>
        <h2 class="ws-page-head__title">教学数据</h2>
        <p class="ws-page-head__desc">基于平台日快照与学习行为流的七视图看板，辅助教师调整教学策略。</p>
      </div>
    </header>

    <section class="panel board">
      <div class="panel__head board__head">
        <h2 class="panel__bare-title">教学数据看板</h2>
        <span class="board-date"><InkIcon name="clock" :size="14" />近 30 日</span>
        <span class="board-class">七视图口径</span>
      </div>

      <div class="board-grid">
        <!-- 使用曲线（宽格） -->
        <div class="board-cell board-cell--wide">
          <h3>使用曲线 <small><i class="dot dot--blue" />活跃用户 <i class="dot dot--green" />AI 提问</small></h3>
          <VChart class="usage-chart usage-chart--lg" :option="usageOption" autoresize />
        </div>

        <!-- 提问词云 -->
        <div class="board-cell">
          <h3>全班提问词云</h3>
          <div class="wordcloud">
            <span
              v-for="tag in wordTags"
              :key="tag.name"
              :style="{ fontSize: `${tag.fontSize}px`, color: tag.color, transform: `rotate(${tag.rotate}deg)` }"
              :title="`${tag.name}：${tag.value} 次`"
            >{{ tag.name }}</span>
          </div>
          <p v-if="!wordTags.length" class="ws-empty-text">暂无提问数据</p>
        </div>

        <!-- 高频难点 TOP5（hard-list） -->
        <div class="board-cell">
          <h3>高频难点 TOP5</h3>
          <ol class="hard-list">
            <li v-for="(d, i) in difficult" :key="d.topic">
              <span class="hard-rank">{{ i + 1 }}</span>
              <span>{{ d.topic }}</span>
              <b>{{ d.heat }}</b>
            </li>
          </ol>
          <p v-if="!difficult.length" class="ws-empty-text">暂无难点数据</p>
        </div>

        <!-- 提交行为画像 -->
        <div class="board-cell">
          <h3>提交行为画像</h3>
          <VChart class="submit-chart" :option="submitOption" autoresize />
        </div>

        <!-- 质量分布 -->
        <div class="board-cell">
          <h3>质量分布</h3>
          <VChart class="quality-chart" :option="qualityOption" autoresize />
        </div>

        <!-- 学生学习画像 -->
        <div class="board-cell">
          <h3>学生学习画像</h3>
          <div class="profile-picker">
            <el-select v-model="selectedClassId" placeholder="选择班级" filterable size="small" @change="onClassChange">
              <el-option v-for="c in classes" :key="c.id" :label="c.name" :value="c.id" />
            </el-select>
            <el-select
              v-model="selectedStudentId"
              placeholder="选择学生"
              filterable
              size="small"
              :disabled="!selectedClassId"
              @change="loadProfile"
            >
              <el-option v-for="s in classStudents" :key="s.id" :label="s.displayName" :value="s.id" />
            </el-select>
          </div>
          <div v-ink-loading="profileLoading">
            <VChart v-if="profile" class="profile-chart" :option="profileOption" autoresize />
            <el-empty v-else description="选择学生后查看四档学习画像" :image-size="60" />
            <ul v-if="profile" class="profile-meta">
              <li v-for="m in profileMeta" :key="m.label">
                <i :style="{ background: m.color }" />{{ m.label }}<b>{{ m.value }}%</b>
              </li>
            </ul>
          </div>
        </div>

        <!-- 需关注名单（watch-list） -->
        <div class="board-cell">
          <h3>
            需关注名单
            <button class="board-cell__more btn btn--ghost btn--sm" type="button" @click="openAddDialog">加入关注</button>
          </h3>
          <ul class="watch-list">
            <li v-for="row in watchlist" :key="row.id">
              <span
                class="ws-avatar ws-avatar--sm"
                :style="{ background: avatarTone(row.studentName) }"
              >{{ row.studentName.charAt(0) }}</span>
              <b>{{ row.studentName }}</b>
              <span
                class="status-pill"
                :class="pillClass(statusOf(watchLevelMap, row.level).type)"
              >{{ statusOf(watchLevelMap, row.level).label }}</span>
              <span class="watch-list__meta">
                <small class="watch-time">{{ formatDateTime(row.createdAt) }}</small>
                <button
                  class="btn btn--ghost btn--sm"
                  type="button"
                  :disabled="row.isResolved"
                  @click="onResolve(row)"
                >解除</button>
              </span>
              <small class="watch-list__reason">
                {{ row.className }} · {{ row.reason }}{{ row.isResolved ? '（已解除）' : '' }}
              </small>
            </li>
          </ul>
          <p v-if="!watchlist.length" class="ws-empty-text">暂无需关注学生</p>
        </div>
      </div>
    </section>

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
@use '@/styles/mixins' as *;
@use './workspace-shared' as *;

.usage-chart--lg { height: 260px; }

.profile-picker {
  display: flex;
  gap: 10px;
  margin-bottom: 10px;

  .el-select { flex: 1; }
}

.watch-time {
  font-size: 10.5px;
  color: $color-ink-400;
  font-variant-numeric: tabular-nums;
}

.board-cell__more.btn {
  height: 26px;
  padding: 0 10px;
  font-size: 11px;
}

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

@include respond-to(tablet) {
  .usage-chart--lg { height: 220px; }
}
</style>