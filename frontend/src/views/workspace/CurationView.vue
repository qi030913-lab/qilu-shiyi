<script setup lang="ts">
// 策展审核：审核队列（筛选/分页/批量通过/抽屉日志）+ 认领审批 + 评论审核
import { onMounted, ref } from 'vue'
import {
  approveClaim,
  approveComment,
  approveReviewTask,
  batchApproveReviewTasks,
  getModerationComments,
  getReviewTaskDetail,
  getReviewTasks,
  getWorkspaceClaims,
  hideComment,
  rejectClaim,
  rejectReviewTask,
  requestReviewChanges,
} from '@/api/workspace'
import { formatDateTime } from '@/utils/format'
import {
  claimStatusMap,
  commentStatusMap,
  reviewStatusMap,
  reviewTargetMap,
  statusOf,
} from './status-maps'
import type {
  ClaimModeration,
  ModerationComment,
  ReviewTask,
  ReviewTaskDetail,
} from '@/types'

// ---------- 通用 ----------
const activeTab = ref<'review' | 'claim' | 'comment'>('review')

function errorMessage(err: unknown): string {
  return (err as { message?: string })?.message ?? '操作失败，请稍后再试'
}

// ---------- 审核队列 ----------
const loading = ref(false)
const tasks = ref<ReviewTask[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(10)
const targetType = ref('')
const statusFilter = ref('')
const selected = ref<ReviewTask[]>([])
const detail = ref<ReviewTaskDetail | null>(null)
const drawerOpen = ref(false)
const acting = ref(false)

async function loadTasks() {
  loading.value = true
  try {
    const resp = await getReviewTasks({
      page: page.value,
      pageSize: pageSize.value,
      targetType: targetType.value || undefined,
      status: statusFilter.value || undefined,
    })
    tasks.value = resp.items
    total.value = resp.total
  } catch (err) {
    ElMessage.error(errorMessage(err))
  } finally {
    loading.value = false
  }
}

function resetAndLoad() {
  page.value = 1
  loadTasks()
}

function isActionable(row: ReviewTask): boolean {
  return row.status === 'pending' || row.status === 'changes_requested'
}

async function openDetail(row: ReviewTask) {
  try {
    detail.value = await getReviewTaskDetail(row.id)
    drawerOpen.value = true
  } catch (err) {
    ElMessage.error(errorMessage(err))
  }
}

async function onApprove(row: ReviewTask) {
  try {
    await ElMessageBox.confirm(`确认通过《${row.targetTitle}》？通过后对象将自动发布。`, '审核通过', {
      type: 'success',
      confirmButtonText: '确认通过',
      cancelButtonText: '取消',
    })
  } catch {
    return
  }
  try {
    const updated = await approveReviewTask(row.id)
    ElMessage.success('已通过审核并发布')
    if (detail.value?.id === row.id) detail.value = updated
    loadTasks()
  } catch (err) {
    ElMessage.error(errorMessage(err))
  }
}

async function onReject(row: ReviewTask) {
  let reason = ''
  try {
    const { value } = await ElMessageBox.prompt('请填写驳回原因，将随站内通知发给提交人。', '审核驳回', {
      confirmButtonText: '确认驳回',
      cancelButtonText: '取消',
      inputType: 'textarea',
      inputPlaceholder: '例如：素材来源不明，请补充采访凭证',
      inputValidator: (v: string) => (v && v.trim() ? true : '驳回原因不能为空'),
    })
    reason = value
  } catch {
    return
  }
  try {
    const updated = await rejectReviewTask(row.id, reason.trim())
    ElMessage.success('已驳回')
    if (detail.value?.id === row.id) detail.value = updated
    loadTasks()
  } catch (err) {
    ElMessage.error(errorMessage(err))
  }
}

async function onChange(row: ReviewTask) {
  let reason = ''
  try {
    const { value } = await ElMessageBox.prompt('请填写修改意见，退回后学生可修改重新提交。', '退回修改', {
      confirmButtonText: '确认退回',
      cancelButtonText: '取消',
      inputType: 'textarea',
      inputPlaceholder: '例如：请补充采访时间、地点与受访人信息',
      inputValidator: (v: string) => (v && v.trim() ? true : '修改意见不能为空'),
    })
    reason = value
  } catch {
    return
  }
  try {
    const updated = await requestReviewChanges(row.id, reason.trim())
    ElMessage.success('已退回修改')
    if (detail.value?.id === row.id) detail.value = updated
    loadTasks()
  } catch (err) {
    ElMessage.error(errorMessage(err))
  }
}

async function onBatchApprove() {
  const ids = selected.value.filter(isActionable).map((r) => r.id)
  if (!ids.length) {
    ElMessage.warning('请先勾选待处理的审核任务')
    return
  }
  try {
    await ElMessageBox.confirm(`将批量通过 ${ids.length} 条审核任务，已处理任务会自动跳过，确认继续？`, '批量通过', {
      type: 'warning',
    })
  } catch {
    return
  }
  acting.value = true
  try {
    const result = await batchApproveReviewTasks(ids)
    ElMessage.success(`批量通过 ${result.processed} 条，跳过 ${result.skipped.length} 条`)
    selected.value = []
    loadTasks()
  } catch (err) {
    ElMessage.error(errorMessage(err))
  } finally {
    acting.value = false
  }
}

// ---------- 认领审批 ----------
const claimLoading = ref(false)
const claims = ref<ClaimModeration[]>([])
const claimStatus = ref('pending')
const claimLoaded = ref(false)

async function loadClaims() {
  claimLoading.value = true
  try {
    claims.value = await getWorkspaceClaims(claimStatus.value || undefined)
  } catch (err) {
    ElMessage.error(errorMessage(err))
  } finally {
    claimLoading.value = false
  }
}

async function onClaimApprove(row: ClaimModeration) {
  try {
    await ElMessageBox.confirm(`确认通过 ${row.claimantName} 对《${row.entryTitle}》的认领申请？`, '认领审批', {
      type: 'success',
    })
  } catch {
    return
  }
  try {
    Object.assign(row, await approveClaim(row.id))
    ElMessage.success('认领已通过')
  } catch (err) {
    ElMessage.error(errorMessage(err))
  }
}

async function onClaimReject(row: ClaimModeration) {
  let reason = ''
  try {
    const { value } = await ElMessageBox.prompt('请填写驳回原因。', '驳回复核认领', {
      inputType: 'textarea',
      inputValidator: (v: string) => (v && v.trim() ? true : '驳回原因不能为空'),
    })
    reason = value
  } catch {
    return
  }
  try {
    Object.assign(row, await rejectClaim(row.id, reason.trim()))
    ElMessage.success('已驳回认领')
  } catch (err) {
    ElMessage.error(errorMessage(err))
  }
}

// ---------- 评论审核 ----------
const commentLoading = ref(false)
const comments = ref<ModerationComment[]>([])
const commentStatus = ref('pending')
const commentLoaded = ref(false)

async function loadComments() {
  commentLoading.value = true
  try {
    comments.value = await getModerationComments(commentStatus.value)
  } catch (err) {
    ElMessage.error(errorMessage(err))
  } finally {
    commentLoading.value = false
  }
}

async function onCommentApprove(row: ModerationComment) {
  try {
    Object.assign(row, await approveComment(row.id))
    ElMessage.success('评论已放行展示')
  } catch (err) {
    ElMessage.error(errorMessage(err))
  }
}

async function onCommentHide(row: ModerationComment) {
  let reason = ''
  try {
    const { value } = await ElMessageBox.prompt('请填写隐藏说明（可选，将记录到审计日志）。', '隐藏评论', {
      inputType: 'textarea',
      inputValue: '内容与条目无关',
    })
    reason = value ?? ''
  } catch {
    return
  }
  try {
    Object.assign(row, await hideComment(row.id, reason.trim()))
    ElMessage.success('评论已隐藏')
  } catch (err) {
    ElMessage.error(errorMessage(err))
  }
}

function onTabChange(name: string | number) {
  if (name === 'claim' && !claimLoaded.value) {
    claimLoaded.value = true
    loadClaims()
  }
  if (name === 'comment' && !commentLoaded.value) {
    commentLoaded.value = true
    loadComments()
  }
}

onMounted(loadTasks)
</script>

<template>
  <div>
    <header class="ws-page-head">
      <div>
        <h2 class="ws-page-head__title">策展审核</h2>
        <p class="ws-page-head__desc">学生投稿、续写认领与评论在此统一审核，全部动作留痕并触发站内通知。</p>
      </div>
    </header>

    <el-card shadow="never">
      <el-tabs v-model="activeTab" @tab-change="onTabChange">
        <!-- 审核队列 -->
        <el-tab-pane label="审核队列" name="review">
          <div class="ws-toolbar">
            <el-radio-group v-model="targetType" size="small" @change="resetAndLoad">
              <el-radio-button label="">全部对象</el-radio-button>
              <el-radio-button label="entry">文化条目</el-radio-button>
              <el-radio-button label="work">学生作品</el-radio-button>
            </el-radio-group>
            <el-select v-model="statusFilter" placeholder="全部状态" clearable size="small" style="width: 140px" @change="resetAndLoad">
              <el-option label="待审核" value="pending" />
              <el-option label="退回修改" value="changes_requested" />
              <el-option label="已通过" value="approved" />
              <el-option label="已驳回" value="rejected" />
            </el-select>
            <el-button size="small" :loading="loading" @click="loadTasks">刷新</el-button>
            <span class="ws-toolbar__spacer" />
            <el-button size="small" type="primary" :loading="acting" @click="onBatchApprove">
              批量通过（{{ selected.filter(isActionable).length }}）
            </el-button>
          </div>

          <el-table
            v-loading="loading"
            :data="tasks"
            row-key="id"
            @selection-change="(rows) => (selected = rows)"
          >
            <el-table-column type="selection" width="44" :selectable="isActionable" />
            <el-table-column label="审核对象" min-width="240">
              <template #default="{ row }">
                <p class="cell-title">{{ row.targetTitle }}</p>
                <div class="cell-meta">
                  <el-tag size="small" :type="statusOf(reviewTargetMap, row.targetType).type">
                    {{ statusOf(reviewTargetMap, row.targetType).label }}
                  </el-tag>
                  <span>#{{ row.id }}</span>
                </div>
              </template>
            </el-table-column>
            <el-table-column prop="submittedByName" label="提交人" width="100" />
            <el-table-column prop="reason" label="提交说明" min-width="160" show-overflow-tooltip />
            <el-table-column label="状态" width="100">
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
            <el-table-column label="操作" width="230" fixed="right">
              <template #default="{ row }">
                <el-button link type="primary" size="small" @click="openDetail(row as ReviewTask)">详情</el-button>
                <template v-if="isActionable(row as ReviewTask)">
                  <el-button link type="success" size="small" @click="onApprove(row as ReviewTask)">通过</el-button>
                  <el-button link type="warning" size="small" @click="onChange(row as ReviewTask)">退改</el-button>
                  <el-button link type="danger" size="small" @click="onReject(row as ReviewTask)">驳回</el-button>
                </template>
                <span v-else class="done-text">已处理</span>
              </template>
            </el-table-column>
            <template #empty>暂无符合条件的审核任务</template>
          </el-table>

          <div class="pager">
            <el-pagination
              v-model:current-page="page"
              v-model:page-size="pageSize"
              :total="total"
              :page-sizes="[10, 20, 50]"
              layout="total, sizes, prev, pager, next"
              background
              small
              @current-change="loadTasks"
              @size-change="resetAndLoad"
            />
          </div>
        </el-tab-pane>

        <!-- 认领审批 -->
        <el-tab-pane label="续写认领" name="claim">
          <div class="ws-toolbar">
            <el-select v-model="claimStatus" size="small" style="width: 140px" @change="loadClaims">
              <el-option label="待审批" value="pending" />
              <el-option label="已通过" value="approved" />
              <el-option label="已驳回" value="rejected" />
            </el-select>
            <el-button size="small" :loading="claimLoading" @click="loadClaims">刷新</el-button>
          </div>
          <el-table v-loading="claimLoading" :data="claims" row-key="id">
            <el-table-column label="条目" min-width="200">
              <template #default="{ row }">
                <p class="cell-title">{{ row.entryTitle }}</p>
              </template>
            </el-table-column>
            <el-table-column prop="claimantName" label="申请人" width="100" />
            <el-table-column prop="reason" label="认领理由" min-width="200" show-overflow-tooltip />
            <el-table-column label="状态" width="100">
              <template #default="{ row }">
                <el-tag size="small" :type="statusOf(claimStatusMap, row.status).type">
                  {{ statusOf(claimStatusMap, row.status).label }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="申请时间" width="110">
              <template #default="{ row }">
                {{ formatDateTime(row.createdAt) }}
              </template>
            </el-table-column>
            <el-table-column label="操作" width="150" fixed="right">
              <template #default="{ row }">
                <template v-if="row.status === 'pending'">
                  <el-button link type="success" size="small" @click="onClaimApprove(row as ClaimModeration)">通过</el-button>
                  <el-button link type="danger" size="small" @click="onClaimReject(row as ClaimModeration)">驳回</el-button>
                </template>
                <span v-else class="done-text">已处理</span>
              </template>
            </el-table-column>
            <template #empty>暂无认领申请</template>
          </el-table>
        </el-tab-pane>

        <!-- 评论审核 -->
        <el-tab-pane label="评论审核" name="comment">
          <div class="ws-toolbar">
            <el-select v-model="commentStatus" size="small" style="width: 140px" @change="loadComments">
              <el-option label="待审核" value="pending" />
              <el-option label="已展示" value="visible" />
              <el-option label="已隐藏" value="hidden" />
              <el-option label="全部" value="all" />
            </el-select>
            <el-button size="small" :loading="commentLoading" @click="loadComments">刷新</el-button>
          </div>
          <el-table v-loading="commentLoading" :data="comments" row-key="id">
            <el-table-column label="所属条目" min-width="180">
              <template #default="{ row }">
                <p class="cell-title">{{ row.entryTitle }}</p>
              </template>
            </el-table-column>
            <el-table-column prop="authorName" label="作者" width="100" />
            <el-table-column label="类型" width="90">
              <template #default="{ row }">
                {{ row.type === 'continuation' ? '续写' : '评论' }}
              </template>
            </el-table-column>
            <el-table-column prop="content" label="内容" min-width="240" show-overflow-tooltip />
            <el-table-column label="状态" width="96">
              <template #default="{ row }">
                <el-tag size="small" :type="statusOf(commentStatusMap, row.status).type">
                  {{ statusOf(commentStatusMap, row.status).label }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="150" fixed="right">
              <template #default="{ row }">
                <el-button
                  link
                  type="success"
                  size="small"
                  :disabled="row.status === 'visible'"
                  @click="onCommentApprove(row as ModerationComment)"
                >
                  放行
                </el-button>
                <el-button
                  link
                  type="danger"
                  size="small"
                  :disabled="row.status === 'hidden'"
                  @click="onCommentHide(row as ModerationComment)"
                >
                  隐藏
                </el-button>
              </template>
            </el-table-column>
            <template #empty>暂无评论</template>
          </el-table>
        </el-tab-pane>
      </el-tabs>
    </el-card>

    <!-- 审核详情抽屉 -->
    <el-drawer v-model="drawerOpen" title="审核任务详情" size="460px">
      <template v-if="detail">
        <el-descriptions :column="1" border size="small">
          <el-descriptions-item label="对象标题">{{ detail.targetTitle }}</el-descriptions-item>
          <el-descriptions-item label="对象类型">
            {{ statusOf(reviewTargetMap, detail.targetType).label }}
          </el-descriptions-item>
          <el-descriptions-item label="内容摘要">{{ detail.targetSummary || '—' }}</el-descriptions-item>
          <el-descriptions-item label="提交人">{{ detail.submittedByName }}</el-descriptions-item>
          <el-descriptions-item label="提交说明">{{ detail.reason || '—' }}</el-descriptions-item>
          <el-descriptions-item label="当前状态">
            <el-tag size="small" :type="statusOf(reviewStatusMap, detail.status).type">
              {{ statusOf(reviewStatusMap, detail.status).label }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="提交时间">{{ formatDateTime(detail.createdAt) }}</el-descriptions-item>
          <el-descriptions-item label="处理时间">{{ formatDateTime(detail.handledAt) }}</el-descriptions-item>
        </el-descriptions>

        <h3 class="log-title">审核日志</h3>
        <el-timeline v-if="detail.logs.length">
          <el-timeline-item
            v-for="log in detail.logs"
            :key="log.id"
            :timestamp="`${log.reviewerName} · ${formatDateTime(log.createdAt)}`"
            placement="top"
          >
            <el-tag size="small" class="log-tag">{{ statusOf(reviewStatusMap, log.action).label || log.action }}</el-tag>
            <p class="log-comment">{{ log.comment || '（无附言）' }}</p>
          </el-timeline-item>
        </el-timeline>
        <p v-else class="ws-empty-text">暂无处理记录，等待首次审核。</p>

        <div v-if="isActionable(detail)" class="drawer-actions">
          <el-button type="success" @click="onApprove(detail)">审核通过</el-button>
          <el-button type="warning" @click="onChange(detail)">退回修改</el-button>
          <el-button type="danger" @click="onReject(detail)">驳回</el-button>
        </div>
      </template>
    </el-drawer>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use './workspace-shared' as *;

.cell-title {
  font-size: $fs-sm;
  font-weight: 600;
  color: $color-ink-800;
  margin: 0 0 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cell-meta {
  display: flex;
  align-items: center;
  gap: $sp-2;
  font-size: $fs-xs;
  color: $color-ink-400;
}

.done-text {
  font-size: $fs-sm;
  color: $color-ink-400;
}

.pager {
  display: flex;
  justify-content: flex-end;
  margin-top: $sp-4;
}

.log-title {
  font-family: $font-song;
  font-size: $fs-md;
  font-weight: 700;
  color: $color-ink-800;
  margin: $sp-6 0 $sp-4;
}

.log-tag {
  margin-bottom: 4px;
}

.log-comment {
  font-size: $fs-sm;
  color: $color-ink-700;
  line-height: $lh-base;
}

.drawer-actions {
  display: flex;
  gap: $sp-3;
  margin-top: $sp-6;
}
</style>
