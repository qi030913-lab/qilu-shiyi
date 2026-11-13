<script setup lang="ts">
// 消息通知：审核/认领/评论/系统站内信，单条已读、全部已读、点击跳转
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/api/profile'
import { formatDateTime } from '@/utils/format'
import { notificationCategoryMap, statusOf } from './status-maps'
import type { NotificationItem } from '@/types'

const router = useRouter()
const loading = ref(false)
const all = ref<NotificationItem[]>([])
const filter = ref<'all' | 'unread'>('all')
const page = ref(1)
const pageSize = 10

// 演示规模下一次拉取百条，筛选/分页在客户端完成，避免未读口径被服务端分页切断
async function load() {
  loading.value = true
  try {
    const resp = await listNotifications({ page: 1, pageSize: 100 })
    all.value = resp.items
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '通知加载失败')
  } finally {
    loading.value = false
  }
}

const filtered = computed(() =>
  filter.value === 'unread' ? all.value.filter((n) => !n.isRead) : all.value,
)
const paged = computed(() =>
  filtered.value.slice((page.value - 1) * pageSize, page.value * pageSize),
)
const unreadCount = computed(() => all.value.filter((n) => !n.isRead).length)

function onFilterChange() {
  page.value = 1
}

async function onRead(row: NotificationItem) {
  if (row.isRead) return
  try {
    Object.assign(row, await markNotificationRead(row.id))
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '操作失败')
  }
}

async function onReadAll() {
  if (!unreadCount.value) {
    ElMessage.info('没有未读消息')
    return
  }
  try {
    const { updated } = await markAllNotificationsRead()
    all.value.forEach((n) => {
      n.isRead = true
    })
    ElMessage.success(`已将 ${updated} 条消息标记为已读`)
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '操作失败')
  }
}

async function onOpen(row: NotificationItem) {
  await onRead(row)
  if (row.link && row.link.startsWith('/')) router.push(row.link)
}

onMounted(load)
</script>

<template>
  <div>
    <header class="ws-page-head">
      <div>
        <h2 class="ws-page-head__title">消息通知</h2>
        <p class="ws-page-head__desc">审核结果、认领审批与评论审核的站内通知都会汇总到这里。</p>
      </div>
    </header>

    <el-card shadow="never">
      <div class="ws-toolbar">
        <el-radio-group v-model="filter" size="small" @change="onFilterChange">
          <el-radio-button label="all">全部（{{ all.length }}）</el-radio-button>
          <el-radio-button label="unread">未读（{{ unreadCount }}）</el-radio-button>
        </el-radio-group>
        <span class="ws-toolbar__spacer" />
        <el-button size="small" type="primary" plain :disabled="!unreadCount" @click="onReadAll">
          全部已读
        </el-button>
        <el-button size="small" @click="load">刷新</el-button>
      </div>

      <el-table
        v-loading="loading"
        :data="paged"
        row-key="id"
        :row-class-name="({ row }) => (row.isRead ? '' : 'row-unread')"
      >
        <el-table-column label="分类" width="96">
          <template #default="{ row }">
            <el-tag size="small" :type="statusOf(notificationCategoryMap, row.category).type">
              {{ statusOf(notificationCategoryMap, row.category).label }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="内容" min-width="320">
          <template #default="{ row }">
            <p :class="['msg-title', { unread: !row.isRead }]">{{ row.title }}</p>
            <p class="msg-content">{{ row.content || '—' }}</p>
          </template>
        </el-table-column>
        <el-table-column label="时间" width="120">
          <template #default="{ row }">
            {{ formatDateTime(row.createdAt) }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="150" fixed="right">
          <template #default="{ row }">
            <el-button
              link
              type="primary"
              size="small"
              :disabled="!row.link || !row.link.startsWith('/')"
              @click="onOpen(row as NotificationItem)"
            >
              查看详情
            </el-button>
            <el-button link type="info" size="small" :disabled="row.isRead" @click="onRead(row as NotificationItem)">
              标为已读
            </el-button>
          </template>
        </el-table-column>
        <template #empty>暂无消息通知</template>
      </el-table>

      <div class="pager">
        <el-pagination
          v-model:current-page="page"
          :page-size="pageSize"
          :total="filtered.length"
          layout="total, prev, pager, next"
          background
          small
        />
      </div>
    </el-card>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use './workspace-shared' as *;

.msg-title {
  font-size: $fs-sm;
  color: $color-ink-700;
  margin-bottom: 2px;

  &.unread {
    font-weight: 700;
    color: $color-ink-900;

    &::before {
      content: '';
      display: inline-block;
      width: 7px;
      height: 7px;
      margin-right: 6px;
      border-radius: 50%;
      background: $color-cinnabar-500;
      vertical-align: 2px;
    }
  }
}

.msg-content {
  font-size: $fs-xs;
  color: $color-ink-500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

:deep(.row-unread) {
  background: $color-cinnabar-50;
}

.pager {
  display: flex;
  justify-content: flex-end;
  margin-top: $sp-4;
}
</style>
