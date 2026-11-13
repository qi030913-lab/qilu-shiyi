<script setup lang="ts">
// 作品管理：全量作品列表 + 类型/精选筛选 + 精选开关（联动 workspace 精选端点）
import { computed, onMounted, ref } from 'vue'
import { listWorks, type WorkTypeFilter } from '@/api/work'
import { featureWork } from '@/api/workspace'
import { formatCount } from '@/utils/format'
import { workTypeMap } from './status-maps'
import type { Work } from '@/types'

const loading = ref(false)
const works = ref<Work[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(10)
const workType = ref<WorkTypeFilter>('all')
const featuredOnly = ref(false)
const keyword = ref('')

async function load() {
  loading.value = true
  try {
    const resp = await listWorks({
      page: page.value,
      pageSize: pageSize.value,
      workType: workType.value === 'all' ? undefined : workType.value,
      featured: featuredOnly.value || undefined,
    })
    works.value = resp.items
    total.value = resp.total
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '作品列表加载失败')
  } finally {
    loading.value = false
  }
}

// 关键词仅做当前页客户端过滤（/works 端点暂无服务端 keyword 参数）；
// computed 保证翻页拉到新 works 后过滤集自动同步
const filteredWorks = computed<Work[]>(() => {
  const kw = keyword.value.trim().toLowerCase()
  if (!kw) return works.value
  return works.value.filter(
    (w) =>
      w.title.toLowerCase().includes(kw) ||
      w.authorName.toLowerCase().includes(kw) ||
      w.school.toLowerCase().includes(kw),
  )
})

async function onFeatureChange(row: Work, next: boolean) {
  const previous = row.featured
  row.featured = next // 乐观更新
  try {
    await featureWork(row.id, next)
    ElMessage.success(next ? `《${row.title}》已设为精选` : `《${row.title}》已取消精选`)
  } catch (err) {
    row.featured = previous // 回滚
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
        <h2 class="ws-page-head__title">作品管理</h2>
        <p class="ws-page-head__desc">管理学生成果的精选状态，精选作品会在前台学生成果页优先展示。</p>
      </div>
    </header>

    <el-card shadow="never">
      <div class="ws-toolbar">
        <el-radio-group v-model="workType" size="small" @change="resetAndLoad">
          <el-radio-button label="all">全部类型</el-radio-button>
          <el-radio-button v-for="(label, key) in workTypeMap" :key="key" :label="key">
            {{ label }}
          </el-radio-button>
        </el-radio-group>
        <el-checkbox v-model="featuredOnly" @change="resetAndLoad">仅看精选</el-checkbox>
        <el-input
          v-model="keyword"
          size="small"
          placeholder="筛选标题/作者/学校"
          clearable
          style="width: 220px"
        />
        <span class="ws-toolbar__spacer" />
        <el-button size="small" @click="load">刷新</el-button>
      </div>

      <el-table v-loading="loading" :data="keyword.trim() ? filteredWorks : works" row-key="id">
        <el-table-column label="作品" min-width="260">
          <template #default="{ row }">
            <div class="work-cell">
              <el-image v-if="row.cover" :src="row.cover" class="work-cell__cover" fit="cover" />
              <span v-else class="work-cell__placeholder">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                  <rect x="4" y="4" width="16" height="16" rx="2" />
                  <path d="m8.5 10 2.5 3 3-4 3.5 5H6.5l2-4Z" />
                </svg>
              </span>
              <div>
                <p class="cell-title">{{ row.title }}</p>
                <el-tag size="small" type="info">{{ workTypeMap[row.workType] ?? row.workType }}</el-tag>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="authorName" label="作者" width="100" />
        <el-table-column prop="school" label="学校" min-width="180" show-overflow-tooltip />
        <el-table-column label="点赞" width="90" align="center">
          <template #default="{ row }">{{ formatCount(row.likeCount) }}</template>
        </el-table-column>
        <el-table-column label="精选" width="100" align="center">
          <template #default="{ row }">
            <el-switch
              :model-value="row.featured"
              inline-prompt
              active-text="精"
              inactive-text="—"
              @change="(val) => onFeatureChange(row as Work, Boolean(val))"
            />
          </template>
        </el-table-column>
        <template #empty>暂无符合条件的作品</template>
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

.work-cell {
  display: flex;
  align-items: center;
  gap: $sp-3;

  &__cover,
  &__placeholder {
    width: 52px;
    height: 40px;
    border-radius: $radius-sm;
    flex-shrink: 0;
  }

  &__placeholder {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: $color-paper-200;
    color: $color-ink-400;
  }
}

.cell-title {
  font-size: $fs-sm;
  font-weight: 600;
  color: $color-ink-800;
  margin-bottom: 4px;
  max-width: 320px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pager {
  display: flex;
  justify-content: flex-end;
  margin-top: $sp-4;
}
</style>
