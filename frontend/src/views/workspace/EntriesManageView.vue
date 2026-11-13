<script setup lang="ts">
// 条目管理：全状态条目列表 + 状态/关键词筛选 + 精选开关（仅已发布条目可设精选）
import { onMounted, ref } from 'vue'
import { listEntries } from '@/api/entry'
import { featureEntry } from '@/api/workspace'
import { formatCount } from '@/utils/format'
import { entryStatusMap, statusOf } from './status-maps'
import type { EntryStatus, EntrySummary } from '@/types'

const loading = ref(false)
const entries = ref<EntrySummary[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(10)
const statusFilter = ref<EntryStatus | ''>('')
const keyword = ref('')

// 公开 /entries 端点只返回可见条目（后端 _visible_queryset），草稿/待审核/驳回走审核中心，
// 因此工作台这里仅提供可达的两个子集；清空即“全部可见条目”
const statusOptions: { label: string; value: EntryStatus }[] = [
  { label: '已发布', value: 'published' },
  { label: '精选', value: 'featured' },
]

async function load() {
  loading.value = true
  try {
    const resp = await listEntries({
      page: page.value,
      pageSize: pageSize.value,
      status: statusFilter.value || undefined,
      keyword: keyword.value.trim() || undefined,
    })
    entries.value = resp.items
    total.value = resp.total
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '条目列表加载失败')
  } finally {
    loading.value = false
  }
}

function canFeature(row: EntrySummary): boolean {
  return row.status === 'published' || row.status === 'featured'
}

async function onFeatureChange(row: EntrySummary, next: boolean) {
  const previousStatus = row.status
  // 乐观更新：与后端状态机同口径
  row.status = next ? 'featured' : 'published'
  try {
    await featureEntry(row.id, next)
    ElMessage.success(next ? `《${row.title}》已设为精选` : `《${row.title}》已取消精选`)
  } catch (err) {
    row.status = previousStatus
    ElMessage.error((err as { message?: string })?.message ?? '操作失败，已恢复原状态')
  }
}

function resetAndLoad() {
  page.value = 1
  load()
}

onMounted(load)
</script>

<template>
  <div>
    <header class="ws-page-head">
      <div>
        <h2 class="ws-page-head__title">条目管理</h2>
        <p class="ws-page-head__desc">管理文化条目的发布与精选状态，仅已发布条目可设为精选，草稿与待审核条目请先走审核流。</p>
      </div>
    </header>

    <el-card shadow="never">
      <div class="ws-toolbar">
        <el-select
          v-model="statusFilter"
          placeholder="全部可见"
          clearable
          size="small"
          style="width: 150px"
          @change="resetAndLoad"
        >
          <el-option
            v-for="opt in statusOptions"
            :key="opt.value"
            :label="opt.label"
            :value="opt.value"
          />
        </el-select>
        <el-input
          v-model="keyword"
          size="small"
          placeholder="搜索标题/摘要/标签/地区"
          clearable
          style="width: 260px"
          @keyup.enter="resetAndLoad"
          @clear="resetAndLoad"
        />
        <el-button size="small" type="primary" plain @click="resetAndLoad">查询</el-button>
        <span class="ws-toolbar__spacer" />
        <el-button size="small" @click="load">刷新</el-button>
      </div>

      <el-table v-loading="loading" :data="entries" row-key="id">
        <el-table-column label="条目" min-width="280">
          <template #default="{ row }">
            <p class="cell-title">{{ row.title }}</p>
            <p class="cell-sub">{{ row.categoryLabel }} · {{ row.regionName }}</p>
          </template>
        </el-table-column>
        <el-table-column label="标签" min-width="160">
          <template #default="{ row }">
            <span v-if="!row.tags.length" class="done-text">—</span>
            <el-tag
              v-for="tag in row.tags.slice(0, 3)"
              :key="tag"
              size="small"
              class="tag-chip"
            >
              {{ tag }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="浏览" width="90" align="center">
          <template #default="{ row }">{{ formatCount(row.viewCount) }}</template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag size="small" :type="statusOf(entryStatusMap, row.status).type">
              {{ statusOf(entryStatusMap, row.status).label }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="精选" width="110" align="center">
          <template #default="{ row }">
            <el-tooltip
              :disabled="canFeature(row as EntrySummary)"
              content="仅已发布条目可设置精选"
              placement="top"
            >
              <span class="switch-wrap">
                <el-switch
                  :model-value="row.status === 'featured'"
                  :disabled="!canFeature(row as EntrySummary)"
                  inline-prompt
                  active-text="精"
                  inactive-text="—"
                  @change="(val) => onFeatureChange(row as EntrySummary, Boolean(val))"
                />
              </span>
            </el-tooltip>
          </template>
        </el-table-column>
        <template #empty>暂无符合条件的条目</template>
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
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use './workspace-shared' as *;

.cell-title {
  font-size: $fs-sm;
  font-weight: 600;
  color: $color-ink-800;
  margin-bottom: 4px;
  max-width: 360px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cell-sub {
  font-size: $fs-xs;
  color: $color-ink-400;
}

.tag-chip {
  margin-right: 4px;
  margin-bottom: 2px;
}

.done-text {
  font-size: $fs-sm;
  color: $color-ink-400;
}

// 禁用态 tooltip 需要外层非 disabled 元素承接 hover
.switch-wrap {
  display: inline-flex;
}

.pager {
  display: flex;
  justify-content: flex-end;
  margin-top: $sp-4;
}
</style>
