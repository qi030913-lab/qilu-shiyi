<script setup lang="ts">
// 条目治理：全状态检索（含软删）、管理员直编、软删恢复、策展评语、人工关系边编目
import { onMounted, reactive, ref } from 'vue'
import {
  createConsoleRelation,
  deleteConsoleRelation,
  getConsoleCategories,
  getConsoleRelations,
  getConsoleTags,
  getGovernEntries,
  restoreGovernEntry,
  softDeleteGovernEntry,
  updateGovernEntry,
  upsertCurationReview,
} from '@/api/console'
import { formatDateTime } from '@/utils/format'
import { entryStatusMap, statusOf } from '@/views/workspace/status-maps'
import type {
  ConsoleCategory,
  ConsoleEntry,
  ConsoleRelation,
  ConsoleTag,
  EntryStatus,
} from '@/types'

const loading = ref(false)
const entries = ref<ConsoleEntry[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(10)
const keyword = ref('')
const statusFilter = ref<EntryStatus | ''>('')
const categoryFilter = ref('')
const includeDeleted = ref(false)
const categories = ref<ConsoleCategory[]>([])
const tagOptions = ref<ConsoleTag[]>([])

const statusOptions: Array<{ value: EntryStatus | ''; label: string }> = [
  { value: '', label: '全部状态' },
  { value: 'published', label: entryStatusMap.published.label },
  { value: 'featured', label: entryStatusMap.featured.label },
  { value: 'pending', label: entryStatusMap.pending.label },
  { value: 'draft', label: entryStatusMap.draft.label },
  { value: 'rejected', label: entryStatusMap.rejected.label },
]

async function load() {
  loading.value = true
  try {
    const resp = await getGovernEntries({
      page: page.value,
      pageSize: pageSize.value,
      keyword: keyword.value.trim() || undefined,
      status: statusFilter.value,
      categoryKey: categoryFilter.value || undefined,
      includeDeleted: includeDeleted.value,
    })
    entries.value = resp.items
    total.value = resp.total
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '条目列表加载失败')
  } finally {
    loading.value = false
  }
}

function resetAndLoad() {
  page.value = 1
  load()
}

async function loadMeta() {
  const [cats, tags] = await Promise.all([getConsoleCategories(), getConsoleTags()])
  categories.value = cats
  tagOptions.value = tags
}

// ---------- 直编 ----------
const editVisible = ref(false)
const editSaving = ref(false)
const editingId = ref(0)
const editForm = reactive({
  title: '',
  summary: '',
  content: '',
  categoryKey: '',
  tags: [] as string[],
})

function openEdit(row: ConsoleEntry) {
  editingId.value = row.id
  Object.assign(editForm, {
    title: row.title,
    summary: row.summary,
    content: row.content,
    categoryKey: row.categoryKey,
    tags: [...row.tags],
  })
  editVisible.value = true
}

async function submitEdit() {
  if (!editForm.title.trim()) {
    ElMessage.warning('条目标题不能为空')
    return
  }
  editSaving.value = true
  try {
    await updateGovernEntry(editingId.value, {
      title: editForm.title.trim(),
      summary: editForm.summary.trim(),
      content: editForm.content.trim(),
      categoryKey: editForm.categoryKey,
      tags: editForm.tags.map((t) => t.trim()).filter(Boolean),
    })
    ElMessage.success('条目已更新，变更已写入审计日志')
    editVisible.value = false
    load()
    loadMeta()
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '更新失败')
  } finally {
    editSaving.value = false
  }
}

// ---------- 策展评语 ----------
const reviewVisible = ref(false)
const reviewSaving = ref(false)
const reviewEntryId = ref(0)
const reviewForm = reactive({ content: '', rating: 0, isPublished: true })

function openReview(row: ConsoleEntry) {
  reviewEntryId.value = row.id
  // 后端仅开放 upsert 写端点（按管理员+条目唯一），每次打开都是覆盖写入
  Object.assign(reviewForm, { content: '', rating: 0, isPublished: true })
  reviewVisible.value = true
}

async function submitReview() {
  if (!reviewForm.content.trim()) {
    ElMessage.warning('评语内容不能为空')
    return
  }
  reviewSaving.value = true
  try {
    await upsertCurationReview(reviewEntryId.value, {
      content: reviewForm.content.trim(),
      rating: reviewForm.rating || null,
      isPublished: reviewForm.isPublished,
    })
    ElMessage.success('策展评语已保存')
    reviewVisible.value = false
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '评语保存失败')
  } finally {
    reviewSaving.value = false
  }
}

// ---------- 人工关系边 ----------
const relationVisible = ref(false)
const relationLoading = ref(false)
const relationSaving = ref(false)
const relations = ref<ConsoleRelation[]>([])
const relationEntryId = ref(0)
const relationForm = reactive<{ toEntryId: number | undefined; relationType: string; weight: number }>({
  toEntryId: undefined,
  relationType: 'continuation',
  weight: 1,
})

const relationTypeLabels: Record<string, string> = {
  continuation: '续写脉络',
  origin: '源流考证',
  related: '规则相关（种子）',
  similar: '规则相似（种子）',
}

async function openRelations(row: ConsoleEntry) {
  relationEntryId.value = row.id
  relationForm.toEntryId = undefined
  relationForm.relationType = 'continuation'
  relationForm.weight = 1
  relationVisible.value = true
  relationLoading.value = true
  try {
    relations.value = await getConsoleRelations({ entryId: row.id })
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '关系边加载失败')
  } finally {
    relationLoading.value = false
  }
}

async function submitRelation() {
  if (!relationForm.toEntryId) {
    ElMessage.warning('请填写终点条目 ID')
    return
  }
  relationSaving.value = true
  try {
    await createConsoleRelation({
      fromEntryId: relationEntryId.value,
      toEntryId: relationForm.toEntryId,
      relationType: relationForm.relationType,
      weight: relationForm.weight,
    })
    ElMessage.success('人工关系边已建立')
    relationForm.toEntryId = undefined
    relations.value = await getConsoleRelations({ entryId: relationEntryId.value })
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '关系边创建失败')
  } finally {
    relationSaving.value = false
  }
}

async function removeRelation(rel: ConsoleRelation) {
  try {
    await ElMessageBox.confirm(`确认删除「${rel.fromTitle} → ${rel.toTitle}」关系边？`, '删除关系边', {
      type: 'warning',
    })
    await deleteConsoleRelation(rel.id)
    ElMessage.success('关系边已删除')
    relations.value = await getConsoleRelations({ entryId: relationEntryId.value })
  } catch (err) {
    if (err === 'cancel' || (err as { action?: string })?.action === 'cancel') return
    ElMessage.error((err as { message?: string })?.message ?? '关系边删除失败')
  }
}

// ---------- 软删 / 恢复 ----------
async function onToggleDeleted(row: ConsoleEntry) {
  const action = row.deleted ? '恢复' : '软删除'
  try {
    await ElMessageBox.confirm(
      row.deleted
        ? `确认恢复《${row.title}》？恢复后重新对前台可见。`
        : `确认软删除《${row.title}》？软删后前台立即不可见，可在本页恢复。`,
      `${action}条目`,
      { type: 'warning', confirmButtonText: action, cancelButtonText: '取消' },
    )
    if (row.deleted) {
      await restoreGovernEntry(row.id)
    } else {
      await softDeleteGovernEntry(row.id)
    }
    ElMessage.success(`已${action}《${row.title}》`)
    load()
  } catch (err) {
    if (err === 'cancel' || (err as { action?: string })?.action === 'cancel') return
    ElMessage.error((err as { message?: string })?.message ?? `${action}失败`)
  }
}

onMounted(() => {
  loadMeta()
  load()
})
</script>

<template>
  <div>
    <header class="cs-page-head">
      <div>
        <h2 class="cs-page-head__title">条目治理</h2>
        <p class="cs-page-head__desc">
          全状态检索与管理员直编，软删可恢复；策展评语与人工关系边在此编目，所有写操作均留审计痕。
        </p>
      </div>
    </header>

    <el-card shadow="never">
      <div class="cs-toolbar">
        <el-input
          v-model="keyword"
          size="small"
          placeholder="搜索标题/摘要/作者"
          clearable
          style="width: 220px"
          @keyup.enter="resetAndLoad"
          @clear="resetAndLoad"
        />
        <el-select v-model="statusFilter" size="small" style="width: 130px" @change="resetAndLoad">
          <el-option v-for="opt in statusOptions" :key="opt.value" :label="opt.label" :value="opt.value" />
        </el-select>
        <el-select
          v-model="categoryFilter"
          size="small"
          placeholder="全部分类"
          clearable
          style="width: 150px"
          @change="resetAndLoad"
        >
          <el-option v-for="c in categories" :key="c.key" :label="c.label" :value="c.key" />
        </el-select>
        <el-checkbox v-model="includeDeleted" @change="resetAndLoad">含已软删</el-checkbox>
        <el-button size="small" type="primary" @click="resetAndLoad">查询</el-button>
        <span class="cs-toolbar__spacer" />
        <el-button size="small" @click="load">刷新</el-button>
      </div>

      <el-table v-ink-loading="loading" :data="entries" row-key="id">
        <el-table-column label="条目" min-width="260">
          <template #default="{ row }">
            <div class="entry-cell">
              <p class="entry-cell__title" :class="{ 'is-deleted': row.deleted }">{{ row.title }}</p>
              <div class="entry-cell__badges">
                <el-tag size="small" :type="statusOf(entryStatusMap, row.status).type">
                  {{ statusOf(entryStatusMap, row.status).label }}
                </el-tag>
                <el-tag v-if="row.deleted" size="small" type="info">已软删</el-tag>
                <el-tag v-if="row.isSynthetic" size="small" effect="plain">合成</el-tag>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="categoryLabel" label="分类" width="110" />
        <el-table-column prop="regionName" label="地区" min-width="140" show-overflow-tooltip />
        <el-table-column label="作者" width="110">
          <template #default="{ row }">{{ row.authorName || '—' }}</template>
        </el-table-column>
        <el-table-column label="浏览/点赞/评论" width="140" align="center">
          <template #default="{ row }">
            {{ row.viewCount }} / {{ row.likeCount }} / {{ row.commentCount }}
          </template>
        </el-table-column>
        <el-table-column label="更新时间" width="170">
          <template #default="{ row }">{{ formatDateTime(row.updatedAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="250" fixed="right">
          <template #default="{ row }">
            <el-button
              link
              type="primary"
              size="small"
              :disabled="row.deleted"
              @click="openEdit(row as ConsoleEntry)"
            >
              编辑
            </el-button>
            <el-button
              link
              type="primary"
              size="small"
              :disabled="row.deleted"
              @click="openReview(row as ConsoleEntry)"
            >
              评语
            </el-button>
            <el-button link type="primary" size="small" @click="openRelations(row as ConsoleEntry)">
              关系
            </el-button>
            <el-button
              link
              :type="row.deleted ? 'success' : 'danger'"
              size="small"
              @click="onToggleDeleted(row as ConsoleEntry)"
            >
              {{ row.deleted ? '恢复' : '软删' }}
            </el-button>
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

    <!-- 直编弹窗 -->
    <el-dialog v-model="editVisible" title="管理员直编条目" width="640px">
      <el-form label-position="top">
        <el-form-item label="标题" required>
          <el-input v-model="editForm.title" />
        </el-form-item>
        <el-form-item label="分类">
          <el-select v-model="editForm.categoryKey" style="width: 100%">
            <el-option v-for="c in categories" :key="c.key" :label="c.label" :value="c.key" />
          </el-select>
        </el-form-item>
        <el-form-item label="标签（全量替换，最多 10 枚；可直接输入新标签）">
          <el-select
            v-model="editForm.tags"
            multiple
            filterable
            allow-create
            default-first-option
            :reserve-keyword="false"
            placeholder="选择或输入标签"
            style="width: 100%"
          >
            <el-option v-for="t in tagOptions" :key="t.id" :label="t.name" :value="t.name" />
          </el-select>
        </el-form-item>
        <el-form-item label="摘要">
          <el-input v-model="editForm.summary" type="textarea" :rows="2" />
        </el-form-item>
        <el-form-item label="正文">
          <el-input v-model="editForm.content" type="textarea" :rows="6" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editVisible = false">取消</el-button>
        <el-button type="primary" :loading="editSaving" @click="submitEdit">保存</el-button>
      </template>
    </el-dialog>

    <!-- 策展评语弹窗 -->
    <el-dialog v-model="reviewVisible" title="写入策展评语" width="560px">
      <el-form label-position="top">
        <el-form-item label="评语内容（同一管理员对同一条目再次保存即覆盖）" required>
          <el-input v-model="reviewForm.content" type="textarea" :rows="5" placeholder="从文化价值、资料质量、研学建议等角度点评" />
        </el-form-item>
        <el-form-item label="评分">
          <el-rate v-model="reviewForm.rating" />
        </el-form-item>
        <el-form-item label="发布">
          <el-switch v-model="reviewForm.isPublished" active-text="前台可见" inactive-text="仅内部留存" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="reviewVisible = false">取消</el-button>
        <el-button type="primary" :loading="reviewSaving" @click="submitReview">保存评语</el-button>
      </template>
    </el-dialog>

    <!-- 关系边弹窗 -->
    <el-dialog v-model="relationVisible" title="人工关系边编目" width="720px">
      <div v-ink-loading="relationLoading">
        <el-table :data="relations" size="small" row-key="id" class="relation-table">
          <el-table-column label="起点" min-width="180">
            <template #default="{ row }">{{ row.fromTitle }}</template>
          </el-table-column>
          <el-table-column label="关系" width="140">
            <template #default="{ row }">
              <el-tag size="small" :type="row.relationType === 'related' || row.relationType === 'similar' ? 'info' : 'danger'">
                {{ relationTypeLabels[row.relationType] ?? row.relationType }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="终点" min-width="180">
            <template #default="{ row }">{{ row.toTitle }}</template>
          </el-table-column>
          <el-table-column prop="weight" label="权重" width="80" align="center" />
          <el-table-column label="操作" width="80" align="center">
            <template #default="{ row }">
              <el-tooltip
                v-if="row.relationType === 'related' || row.relationType === 'similar'"
                content="规则种子边归种子任务所有，控制台不可删除"
                placement="top"
              >
                <el-button link type="info" size="small" disabled>删除</el-button>
              </el-tooltip>
              <el-button v-else link type="danger" size="small" @click="removeRelation(row as ConsoleRelation)">
                删除
              </el-button>
            </template>
          </el-table-column>
          <template #empty>该条目暂无可展示的关系边</template>
        </el-table>

        <el-divider content-position="left">新增人工边（仅 continuation / origin）</el-divider>
        <div class="relation-form">
          <el-input-number
            v-model="relationForm.toEntryId"
            :min="1"
            controls-position="right"
            placeholder="终点条目 ID"
            style="width: 160px"
          />
          <el-select v-model="relationForm.relationType" style="width: 150px">
            <el-option label="续写脉络 continuation" value="continuation" />
            <el-option label="源流考证 origin" value="origin" />
          </el-select>
          <el-input-number v-model="relationForm.weight" :min="0" :max="32767" controls-position="right" />
          <el-button type="primary" :loading="relationSaving" @click="submitRelation">建立关系</el-button>
        </div>
      </div>
    </el-dialog>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use './console-shared' as *;

.entry-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;

  &__title {
    font-size: $fs-sm;
    font-weight: 600;
    color: $color-ink-800;

    &.is-deleted {
      color: $color-ink-400;
      text-decoration: line-through;
    }
  }

  &__badges {
    display: flex;
    gap: 4px;
    flex-wrap: wrap;
  }
}

.relation-table {
  margin-bottom: $sp-4;
}

.relation-form {
  display: flex;
  flex-wrap: wrap;
  gap: $sp-3;
  align-items: center;
}

.pager {
  display: flex;
  justify-content: flex-end;
  margin-top: $sp-4;
}
</style>
