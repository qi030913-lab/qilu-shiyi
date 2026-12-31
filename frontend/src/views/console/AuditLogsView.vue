<script setup lang="ts">
// 审计日志：只检索不编辑，按动作/对象类型/操作人过滤，明细 JSON 用弹窗查看
import { onMounted, ref } from 'vue'
import { getAuditLogs } from '@/api/console'
import { formatDateTime } from '@/utils/format'
import type { AuditLog } from '@/types'

const loading = ref(false)
const logs = ref<AuditLog[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(10)
const action = ref('')
const targetType = ref('')
const actorId = ref('')

// 动作白名单仅做查询便利，后端 action 是自由字符串，输入框仍可自定义
const actionOptions = [
  'user_create',
  'user_update',
  'review_approve',
  'review_reject',
  'review_changes_requested',
  'feature_entry',
  'unfeature_entry',
  'feature_work',
  'unfeature_work',
  'claim_approved',
  'claim_rejected',
  'comment_visible',
  'comment_hidden',
  // C3 内容治理
  'entry_update',
  'entry_soft_delete',
  'entry_restore',
  'curation_review_write',
  'relation_create',
  'relation_delete',
  'category_create',
  'category_update',
  'tag_create',
  'tag_update',
  'topic_create',
  'topic_update',
  'exhibition_create',
  'exhibition_update',
  'exhibition_item_create',
  'exhibition_item_update',
  'exhibition_item_delete',
  // C4 站点运营
  'announcement_create',
  'announcement_update',
  'announcement_publish',
  'announcement_unpublish',
  'announcement_delete',
  'banner_create',
  'banner_update',
  'banner_delete',
  'ai_content_update',
]
const targetTypeOptions = [
  { value: 'user', label: '用户' },
  { value: 'entry', label: '文化条目' },
  { value: 'work', label: '学生作品' },
  { value: 'claim', label: '认领' },
  { value: 'comment', label: '评论' },
  { value: 'review', label: '审核/评语' },
  { value: 'category', label: '分类' },
  { value: 'tag', label: '标签' },
  { value: 'topic', label: '专题' },
  { value: 'exhibition', label: '数字展览' },
  { value: 'announcement', label: '公告' },
  { value: 'banner', label: 'Banner' },
  { value: 'ai_content', label: 'AI 内容' },
]

async function load() {
  loading.value = true
  try {
    const resp = await getAuditLogs({
      page: page.value,
      pageSize: pageSize.value,
      action: action.value || undefined,
      targetType: targetType.value || undefined,
      actorId: actorId.value ? Number(actorId.value) : undefined,
    })
    logs.value = resp.items
    total.value = resp.total
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '审计日志加载失败')
  } finally {
    loading.value = false
  }
}

function resetAndLoad() {
  page.value = 1
  load()
}

// 明细弹窗
const detailVisible = ref(false)
const detailRow = ref<AuditLog | null>(null)

function openDetail(row: AuditLog) {
  detailRow.value = row
  detailVisible.value = true
}

onMounted(load)
</script>

<template>
  <div>
    <header class="cs-page-head">
      <div>
        <h2 class="cs-page-head__title">审计日志</h2>
        <p class="cs-page-head__desc">
          关键操作留痕：审核、权限变更、停用等动作均记录操作人、时间、IP 与变更明细，只可检索不可修改。
        </p>
      </div>
    </header>

    <el-card shadow="never">
      <div class="cs-toolbar">
        <el-select v-model="action" placeholder="全部动作" clearable filterable size="small"
                   style="width: 200px" @change="resetAndLoad">
          <el-option v-for="a in actionOptions" :key="a" :label="a" :value="a" />
        </el-select>
        <el-select v-model="targetType" placeholder="全部对象类型" clearable size="small"
                   style="width: 150px" @change="resetAndLoad">
          <el-option v-for="t in targetTypeOptions" :key="t.value" :label="t.label" :value="t.value" />
        </el-select>
        <el-input
          v-model="actorId"
          size="small"
          placeholder="操作人 ID"
          clearable
          style="width: 140px"
          @keyup.enter="resetAndLoad"
          @clear="resetAndLoad"
        />
        <el-button size="small" @click="resetAndLoad">查询</el-button>
        <span class="cs-toolbar__spacer" />
        <el-button size="small" @click="load">刷新</el-button>
      </div>

      <el-table v-ink-loading="loading" :data="logs" row-key="id">
        <el-table-column label="时间" width="170">
          <template #default="{ row }">{{ formatDateTime(row.createdAt) }}</template>
        </el-table-column>
        <el-table-column label="操作人" min-width="140">
          <template #default="{ row }">
            <span v-if="row.actorName">{{ row.actorName }}（#{{ row.actorId }}）</span>
            <span v-else class="muted">系统/已删除</span>
          </template>
        </el-table-column>
        <el-table-column prop="action" label="动作" min-width="180">
          <template #default="{ row }">
            <el-tag size="small" effect="plain">{{ row.action }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="对象" min-width="140">
          <template #default="{ row }">{{ row.targetType }} #{{ row.targetId || '—' }}</template>
        </el-table-column>
        <el-table-column prop="ip" label="IP" width="140">
          <template #default="{ row }">{{ row.ip || '—' }}</template>
        </el-table-column>
        <el-table-column label="明细" width="90" align="center">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openDetail(row as AuditLog)">查看</el-button>
          </template>
        </el-table-column>
        <template #empty>暂无符合条件的审计记录</template>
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
          @current-change="load"
          @size-change="resetAndLoad"
        />
      </div>
    </el-card>

    <el-dialog v-model="detailVisible" title="审计明细" width="520px">
      <dl v-if="detailRow" class="detail-list">
        <div><dt>动作</dt><dd>{{ detailRow.action }}</dd></div>
        <div><dt>对象</dt><dd>{{ detailRow.targetType }} #{{ detailRow.targetId || '—' }}</dd></div>
        <div><dt>操作人</dt>
          <dd>{{ detailRow.actorName ? `${detailRow.actorName}（#${detailRow.actorId}）` : '系统/已删除' }}</dd>
        </div>
        <div><dt>时间</dt><dd>{{ formatDateTime(detailRow.createdAt) }}</dd></div>
        <div><dt>IP</dt><dd>{{ detailRow.ip || '—' }}</dd></div>
        <div class="detail-list__json">
          <dt>明细 JSON</dt>
          <dd><pre>{{ JSON.stringify(detailRow.detail, null, 2) }}</pre></dd>
        </div>
      </dl>
    </el-dialog>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use './console-shared' as *;

.muted {
  color: $color-ink-400;
}

.pager {
  display: flex;
  justify-content: flex-end;
  margin-top: $sp-4;
}

.detail-list {
  margin: 0;

  > div {
    display: flex;
    gap: $sp-4;
    padding: $sp-2 0;
    border-bottom: 1px dashed $color-paper-300;
  }

  dt {
    flex-shrink: 0;
    width: 72px;
    color: $color-ink-500;
    font-size: $fs-sm;
  }

  dd {
    margin: 0;
    font-size: $fs-sm;
    color: $color-ink-800;
    word-break: break-all;
  }

  &__json {
    flex-direction: column;
    gap: $sp-2;

    pre {
      margin: 0;
      padding: $sp-3;
      background: $color-paper-100;
      border-radius: $radius-base;
      font-size: $fs-xs;
      white-space: pre-wrap;
      word-break: break-all;
    }
  }
}
</style>
