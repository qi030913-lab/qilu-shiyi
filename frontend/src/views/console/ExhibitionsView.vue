<script setup lang="ts">
// 数字展览治理：展览 CRUD（草稿/展出/归档 + 档期 + 策展人）与展项（作品）编排
import { onMounted, reactive, ref } from 'vue'
import {
  addExhibitionItem,
  createConsoleExhibition,
  deleteExhibitionItem,
  getConsoleExhibitions,
  getConsoleUsers,
  getExhibitionItems,
  updateConsoleExhibition,
  updateExhibitionItem,
} from '@/api/console'
import { listWorks } from '@/api/work'
import { workTypeLabels } from '@/constants/labels'
import type {
  ConsoleExhibition,
  ConsoleExhibitionItem,
  ConsoleUser,
  ExhibitionStatus,
  Work,
} from '@/types'

const loading = ref(false)
const exhibitions = ref<ConsoleExhibition[]>([])
const includeDeleted = ref(false)
const curators = ref<ConsoleUser[]>([])
const works = ref<Work[]>([])

const statusMeta: Record<ExhibitionStatus, { label: string; type: 'info' | 'success' | 'warning' }> = {
  draft: { label: '草稿', type: 'info' },
  published: { label: '展出中', type: 'success' },
  archived: { label: '已归档', type: 'warning' },
}

async function load() {
  loading.value = true
  try {
    exhibitions.value = await getConsoleExhibitions({ includeDeleted: includeDeleted.value })
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '展览列表加载失败')
  } finally {
    loading.value = false
  }
}

async function loadMeta() {
  const [users, workPage] = await Promise.all([
    getConsoleUsers({ page: 1, pageSize: 100 }),
    listWorks({ page: 1, pageSize: 50 }),
  ])
  // 策展人仅教师/管理员可选，与后端 CURATOR_ROLES 同口径
  curators.value = users.items.filter((u) => u.role === 'teacher' || u.role === 'admin')
  works.value = workPage.items
}

// ---------- 展览新建 / 编辑 ----------
const dialogVisible = ref(false)
const saving = ref(false)
const editingId = ref<number | null>(null)
const form = reactive({
  title: '',
  description: '',
  status: 'draft' as ExhibitionStatus,
  curatorId: null as number | null,
  startedAt: null as string | null,
  endedAt: null as string | null,
})

function resetForm() {
  Object.assign(form, {
    title: '',
    description: '',
    status: 'draft',
    curatorId: null,
    startedAt: null,
    endedAt: null,
  })
}

function openCreate() {
  editingId.value = null
  resetForm()
  dialogVisible.value = true
}

function openEdit(row: ConsoleExhibition) {
  editingId.value = row.id
  Object.assign(form, {
    title: row.title,
    description: row.description,
    status: row.status,
    curatorId: row.curatorId,
    startedAt: row.startedAt,
    endedAt: row.endedAt,
  })
  dialogVisible.value = true
}

async function submit() {
  if (!form.title.trim()) {
    ElMessage.warning('展览标题不能为空')
    return
  }
  if (form.startedAt && form.endedAt && form.endedAt < form.startedAt) {
    ElMessage.warning('撤展日期不能早于开展日期')
    return
  }
  saving.value = true
  const payload = {
    title: form.title.trim(),
    description: form.description.trim(),
    status: form.status,
    curatorId: form.curatorId,
    startedAt: form.startedAt,
    endedAt: form.endedAt,
  }
  try {
    if (editingId.value === null) {
      await createConsoleExhibition(payload)
      ElMessage.success('展览已创建')
    } else {
      await updateConsoleExhibition(editingId.value, payload)
      ElMessage.success('展览已更新')
    }
    dialogVisible.value = false
    load()
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '展览保存失败')
  } finally {
    saving.value = false
  }
}

// ---------- 展项编排 ----------
const itemsVisible = ref(false)
const itemsLoading = ref(false)
const items = ref<ConsoleExhibitionItem[]>([])
const itemExhibition = ref<ConsoleExhibition | null>(null)
const addForm = reactive<{ workId: number | undefined; note: string; sortOrder: number | undefined }>({
  workId: undefined,
  note: '',
  sortOrder: undefined,
})
const itemSaving = ref(false)

async function openItems(row: ConsoleExhibition) {
  itemExhibition.value = row
  itemsVisible.value = true
  addForm.workId = undefined
  addForm.note = ''
  addForm.sortOrder = undefined
  await reloadItems()
}

async function reloadItems() {
  if (!itemExhibition.value) return
  itemsLoading.value = true
  try {
    items.value = await getExhibitionItems(itemExhibition.value.id)
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '展项加载失败')
  } finally {
    itemsLoading.value = false
  }
}

async function submitItem() {
  if (!addForm.workId) {
    ElMessage.warning('请选择要加入的作品')
    return
  }
  if (!itemExhibition.value) return
  itemSaving.value = true
  try {
    await addExhibitionItem(itemExhibition.value.id, {
      workId: addForm.workId,
      note: addForm.note.trim() || undefined,
      sortOrder: addForm.sortOrder ?? undefined,
    })
    ElMessage.success('展项已加入，默认排到队尾')
    addForm.workId = undefined
    addForm.note = ''
    addForm.sortOrder = undefined
    await Promise.all([reloadItems(), load()])
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '展项添加失败')
  } finally {
    itemSaving.value = false
  }
}

// 展项微调（排序/策展语）
const itemEditVisible = ref(false)
const itemEditSaving = ref(false)
const itemEditing = ref<ConsoleExhibitionItem | null>(null)
const itemEditForm = reactive({ sortOrder: 0, note: '' })

function openItemEdit(row: ConsoleExhibitionItem) {
  itemEditing.value = row
  Object.assign(itemEditForm, { sortOrder: row.sortOrder, note: row.note })
  itemEditVisible.value = true
}

async function submitItemEdit() {
  if (!itemExhibition.value || !itemEditing.value) return
  itemEditSaving.value = true
  try {
    await updateExhibitionItem(itemExhibition.value.id, itemEditing.value.id, {
      sortOrder: itemEditForm.sortOrder,
      note: itemEditForm.note.trim(),
    })
    ElMessage.success('展项已更新')
    itemEditVisible.value = false
    await reloadItems()
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '展项更新失败')
  } finally {
    itemEditSaving.value = false
  }
}

async function removeItem(row: ConsoleExhibitionItem) {
  if (!itemExhibition.value) return
  try {
    await ElMessageBox.confirm(`确认将「${row.workTitle}」移出本展览？`, '移出展项', { type: 'warning' })
    await deleteExhibitionItem(itemExhibition.value.id, row.id)
    ElMessage.success('展项已移出')
    await Promise.all([reloadItems(), load()])
  } catch (err) {
    if (err === 'cancel' || (err as { action?: string })?.action === 'cancel') return
    ElMessage.error((err as { message?: string })?.message ?? '展项移出失败')
  }
}

// 已在展的作品不可重复选择（后端另有 409 兜底）
function isWorkInShow(workId: number): boolean {
  return items.value.some((i) => i.workId === workId)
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
        <h2 class="cs-page-head__title">数字展览</h2>
        <p class="cs-page-head__desc">
          维护展览档期、策展人与展项编排；展项来自学生作品库，同展览同作品唯一，排序决定前台展出顺序。
        </p>
      </div>
      <el-button type="primary" @click="openCreate">新建展览</el-button>
    </header>

    <el-card shadow="never">
      <div class="cs-toolbar">
        <el-checkbox v-model="includeDeleted" @change="load">含已软删</el-checkbox>
        <span class="cs-toolbar__spacer" />
        <el-button size="small" @click="load">刷新</el-button>
      </div>

      <el-table v-ink-loading="loading" :data="exhibitions" row-key="id">
        <el-table-column label="展览" min-width="260">
          <template #default="{ row }">
            <div class="ex-cell">
              <p class="ex-cell__title" :class="{ 'is-deleted': row.deleted }">{{ row.title }}</p>
              <el-tag v-if="row.deleted" size="small" type="info">已软删</el-tag>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag size="small" :type="statusMeta[row.status as ExhibitionStatus].type">
              {{ statusMeta[row.status as ExhibitionStatus].label }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="策展人" width="120">
          <template #default="{ row }">{{ row.curatorName || '—' }}</template>
        </el-table-column>
        <el-table-column label="档期" min-width="200">
          <template #default="{ row }">
            {{ row.startedAt || '—' }} ～ {{ row.endedAt || '—' }}
          </template>
        </el-table-column>
        <el-table-column prop="itemCount" label="展项数" width="90" align="center" />
        <el-table-column label="操作" width="170" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openEdit(row as ConsoleExhibition)">编辑</el-button>
            <el-button link type="primary" size="small" @click="openItems(row as ConsoleExhibition)">
              展项编排
            </el-button>
          </template>
        </el-table-column>
        <template #empty>暂无展览</template>
      </el-table>
    </el-card>

    <!-- 新建 / 编辑展览 -->
    <el-dialog v-model="dialogVisible" :title="editingId === null ? '新建展览' : '编辑展览'" width="600px">
      <el-form label-position="top">
        <el-form-item label="展览标题" required>
          <el-input v-model="form.title" />
        </el-form-item>
        <el-form-item label="展览说明">
          <el-input v-model="form.description" type="textarea" :rows="3" />
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="form.status" style="width: 100%">
            <el-option label="草稿 draft" value="draft" />
            <el-option label="展出中 published" value="published" />
            <el-option label="已归档 archived" value="archived" />
          </el-select>
        </el-form-item>
        <el-form-item label="策展人（教师/管理员）">
          <el-select v-model="form.curatorId" clearable placeholder="暂不指定" style="width: 100%">
            <el-option v-for="u in curators" :key="u.id" :label="`${u.displayName}（${u.role === 'admin' ? '管理员' : '教师'}）`" :value="u.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="档期">
          <div class="date-range">
            <el-date-picker
              v-model="form.startedAt"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="开展日期"
              style="width: 180px"
            />
            <span>至</span>
            <el-date-picker
              v-model="form.endedAt"
              type="date"
              value-format="YYYY-MM-DD"
              placeholder="撤展日期"
              style="width: 180px"
            />
          </div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submit">保存</el-button>
      </template>
    </el-dialog>

    <!-- 展项编排 -->
    <el-dialog v-model="itemsVisible" :title="`展项编排 · ${itemExhibition?.title ?? ''}`" width="820px">
      <el-table v-ink-loading="itemsLoading" :data="items" row-key="id" size="small">
        <el-table-column prop="sortOrder" label="排序" width="70" align="center" />
        <el-table-column prop="workTitle" label="作品" min-width="200" show-overflow-tooltip />
        <el-table-column label="类型" width="100">
          <template #default="{ row }">{{ workTypeLabels[row.workType as Work['workType']] ?? row.workType }}</template>
        </el-table-column>
        <el-table-column prop="authorName" label="作者" width="100" />
        <el-table-column label="策展语" min-width="160" show-overflow-tooltip>
          <template #default="{ row }">{{ row.note || '—' }}</template>
        </el-table-column>
        <el-table-column label="操作" width="130" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openItemEdit(row as ConsoleExhibitionItem)">
              微调
            </el-button>
            <el-button link type="danger" size="small" @click="removeItem(row as ConsoleExhibitionItem)">
              移出
            </el-button>
          </template>
        </el-table-column>
        <template #empty>本展览暂无展项</template>
      </el-table>

      <el-divider content-position="left">加入展项（留空排序则排到队尾）</el-divider>
      <div class="add-item">
        <el-select v-model="addForm.workId" filterable placeholder="选择学生作品" style="width: 300px">
          <el-option
            v-for="w in works"
            :key="w.id"
            :label="`#${w.id} ${w.title}`"
            :value="w.id"
            :disabled="isWorkInShow(w.id)"
          />
        </el-select>
        <el-input v-model="addForm.note" placeholder="策展语（选填）" style="width: 260px" />
        <el-input-number
          v-model="addForm.sortOrder"
          :min="0"
          controls-position="right"
          placeholder="排序"
          style="width: 130px"
        />
        <el-button type="primary" :loading="itemSaving" @click="submitItem">加入</el-button>
      </div>

      <!-- 展项微调 -->
      <el-dialog v-model="itemEditVisible" title="微调展项" width="420px" append-to-body>
        <el-form label-position="top">
          <el-form-item label="排序值（升序）">
            <el-input-number v-model="itemEditForm.sortOrder" :min="0" controls-position="right" />
          </el-form-item>
          <el-form-item label="策展语">
            <el-input v-model="itemEditForm.note" type="textarea" :rows="3" />
          </el-form-item>
        </el-form>
        <template #footer>
          <el-button @click="itemEditVisible = false">取消</el-button>
          <el-button type="primary" :loading="itemEditSaving" @click="submitItemEdit">保存</el-button>
        </template>
      </el-dialog>
    </el-dialog>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use './console-shared' as *;

.ex-cell {
  display: flex;
  align-items: center;
  gap: $sp-3;

  &__title {
    font-size: $fs-sm;
    font-weight: 600;
    color: $color-ink-800;

    &.is-deleted {
      color: $color-ink-400;
      text-decoration: line-through;
    }
  }
}

.date-range {
  display: flex;
  align-items: center;
  gap: $sp-3;
}

.add-item {
  display: flex;
  flex-wrap: wrap;
  gap: $sp-3;
  align-items: center;
}
</style>
