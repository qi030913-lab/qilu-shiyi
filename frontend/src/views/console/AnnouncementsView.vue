<script setup lang="ts">
// 站点运营·公告：行表治理（草稿/发布 + 置顶 + 定时上下线窗口），显式发布/下架，硬删除
import { onMounted, reactive, ref } from 'vue'
import {
  createConsoleAnnouncement,
  deleteConsoleAnnouncement,
  getConsoleAnnouncements,
  publishConsoleAnnouncement,
  unpublishConsoleAnnouncement,
  updateConsoleAnnouncement,
} from '@/api/console'
import { formatDateTime } from '@/utils/format'
import type { Announcement, AnnouncementStatus } from '@/types'

const loading = ref(false)
const rows = ref<Announcement[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(10)
const statusFilter = ref('')
const keyword = ref('')

const statusMeta: Record<AnnouncementStatus, { label: string; type: 'info' | 'success' }> = {
  draft: { label: '草稿', type: 'info' },
  published: { label: '已发布', type: 'success' },
}

async function load() {
  loading.value = true
  try {
    const resp = await getConsoleAnnouncements({
      page: page.value,
      pageSize: pageSize.value,
      status: statusFilter.value || '',
      keyword: keyword.value || undefined,
    })
    rows.value = resp.items
    total.value = resp.total
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '公告列表加载失败')
  } finally {
    loading.value = false
  }
}

function resetAndLoad() {
  page.value = 1
  load()
}

// ---------- 新建 / 编辑 ----------
const dialogVisible = ref(false)
const saving = ref(false)
const editingId = ref<number | null>(null)
const form = reactive({
  title: '',
  content: '',
  status: 'draft' as AnnouncementStatus,
  isPinned: false,
  publishAt: null as string | null,
  expireAt: null as string | null,
})

function resetForm() {
  Object.assign(form, {
    title: '',
    content: '',
    status: 'draft',
    isPinned: false,
    publishAt: null,
    expireAt: null,
  })
}

function openCreate() {
  editingId.value = null
  resetForm()
  dialogVisible.value = true
}

function openEdit(row: Announcement) {
  editingId.value = row.id
  Object.assign(form, {
    title: row.title,
    content: row.content,
    status: (row.status === 'published' ? 'published' : 'draft') as AnnouncementStatus,
    isPinned: row.isPinned,
    publishAt: row.publishAt,
    expireAt: row.expireAt,
  })
  dialogVisible.value = true
}

async function submit() {
  if (!form.title.trim()) {
    ElMessage.warning('公告标题不能为空')
    return
  }
  if (!form.content.trim()) {
    ElMessage.warning('公告正文不能为空')
    return
  }
  if (form.publishAt && form.expireAt && form.expireAt < form.publishAt) {
    ElMessage.warning('过期时间不能早于生效时间')
    return
  }
  saving.value = true
  try {
    if (editingId.value === null) {
      await createConsoleAnnouncement({ ...form })
      ElMessage.success('公告已创建（默认草稿，发布后前台可见）')
    } else {
      await updateConsoleAnnouncement(editingId.value, { ...form })
      ElMessage.success('公告已更新')
    }
    dialogVisible.value = false
    load()
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '公告保存失败')
  } finally {
    saving.value = false
  }
}

async function togglePublish(row: Announcement) {
  try {
    if (row.status === 'published') {
      await unpublishConsoleAnnouncement(row.id)
      ElMessage.success('已下架回草稿')
    } else {
      await publishConsoleAnnouncement(row.id)
      ElMessage.success('公告已发布')
    }
    load()
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '状态切换失败')
  }
}

async function remove(row: Announcement) {
  try {
    await ElMessageBox.confirm(`确认删除公告「${row.title}」？删除后前台立即不可见且不可恢复。`, '删除公告', {
      type: 'warning',
    })
    await deleteConsoleAnnouncement(row.id)
    ElMessage.success('公告已删除')
    load()
  } catch (err) {
    if (err === 'cancel' || (err as { action?: string })?.action === 'cancel') return
    ElMessage.error((err as { message?: string })?.message ?? '公告删除失败')
  }
}

onMounted(load)
</script>

<template>
  <div>
    <header class="cs-page-head">
      <div>
        <h2 class="cs-page-head__title">公告管理</h2>
        <p class="cs-page-head__desc">
          公告发布后进入前台公告条与站内动态流；支持置顶、定时生效与过期，草稿与未到生效时间的内容不会对匿名用户可见。
        </p>
      </div>
      <el-button type="primary" @click="openCreate">新建公告</el-button>
    </header>

    <el-card shadow="never">
      <div class="cs-toolbar">
        <el-select v-model="statusFilter" placeholder="全部状态" clearable size="small"
                   style="width: 150px" @change="resetAndLoad">
          <el-option label="草稿 draft" value="draft" />
          <el-option label="已发布 published" value="published" />
        </el-select>
        <el-input
          v-model="keyword"
          size="small"
          placeholder="标题/正文关键词"
          clearable
          style="width: 240px"
          @keyup.enter="resetAndLoad"
          @clear="resetAndLoad"
        />
        <el-button size="small" @click="resetAndLoad">查询</el-button>
        <span class="cs-toolbar__spacer" />
        <el-button size="small" @click="load">刷新</el-button>
      </div>

      <el-table v-ink-loading="loading" :data="rows" row-key="id">
        <el-table-column label="公告" min-width="280">
          <template #default="{ row }">
            <div class="ann-cell">
              <p class="ann-cell__title">{{ row.title }}</p>
              <el-tag v-if="row.isPinned" size="small" type="warning">置顶</el-tag>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag size="small" :type="statusMeta[(row.status === 'published' ? 'published' : 'draft') as AnnouncementStatus].type">
              {{ statusMeta[(row.status === 'published' ? 'published' : 'draft') as AnnouncementStatus].label }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="作者" width="120">
          <template #default="{ row }">{{ row.authorName || '—' }}</template>
        </el-table-column>
        <el-table-column label="生效窗口" min-width="220">
          <template #default="{ row }">
            <span v-if="row.publishAt || row.expireAt">
              {{ row.publishAt ? formatDateTime(row.publishAt) : '即时' }} ～
              {{ row.expireAt ? formatDateTime(row.expireAt) : '长期' }}
            </span>
            <span v-else class="muted">即时 ～ 长期</span>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" width="170">
          <template #default="{ row }">{{ formatDateTime(row.createdAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="210" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openEdit(row as Announcement)">编辑</el-button>
            <el-button link :type="row.status === 'published' ? 'warning' : 'success'" size="small"
                       @click="togglePublish(row as Announcement)">
              {{ row.status === 'published' ? '下架' : '发布' }}
            </el-button>
            <el-button link type="danger" size="small" @click="remove(row as Announcement)">删除</el-button>
          </template>
        </el-table-column>
        <template #empty>暂无公告，点击右上角「新建公告」开始编排</template>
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

    <!-- 新建 / 编辑公告 -->
    <el-dialog v-model="dialogVisible" :title="editingId === null ? '新建公告' : '编辑公告'" width="640px">
      <el-form label-position="top">
        <el-form-item label="公告标题" required>
          <el-input v-model="form.title" maxlength="200" show-word-limit />
        </el-form-item>
        <el-form-item label="公告正文" required>
          <el-input v-model="form.content" type="textarea" :rows="5" />
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="form.status" style="width: 220px">
            <el-option label="草稿 draft（前台不可见）" value="draft" />
            <el-option label="已发布 published（前台可见）" value="published" />
          </el-select>
        </el-form-item>
        <el-form-item label="置顶">
          <el-switch v-model="form.isPinned" active-text="置顶公告在前台公告条与动态流优先展示" />
        </el-form-item>
        <el-form-item label="生效 / 过期时间（留空表示即时生效、长期有效）">
          <div class="date-range">
            <el-date-picker
              v-model="form.publishAt"
              type="datetime"
              value-format="YYYY-MM-DDTHH:mm:ss"
              placeholder="生效时间"
              style="width: 220px"
            />
            <span>至</span>
            <el-date-picker
              v-model="form.expireAt"
              type="datetime"
              value-format="YYYY-MM-DDTHH:mm:ss"
              placeholder="过期时间"
              style="width: 220px"
            />
          </div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submit">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use './console-shared' as *;

.muted {
  color: $color-ink-400;
}

.ann-cell {
  display: flex;
  align-items: center;
  gap: $sp-3;

  &__title {
    margin: 0;
    font-size: $fs-sm;
    font-weight: 600;
    color: $color-ink-800;
  }
}

.date-range {
  display: flex;
  align-items: center;
  gap: $sp-3;
  flex-wrap: wrap;
}

.pager {
  display: flex;
  justify-content: flex-end;
  margin-top: $sp-4;
}
</style>
