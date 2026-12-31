<script setup lang="ts">
// 用户管理：分页检索 + 管理员建号 + 角色/停用/资料修正；自降权自停用由后端 409 兜底
import { onMounted, reactive, ref } from 'vue'
import { createConsoleUser, getConsoleUsers, updateConsoleUser } from '@/api/console'
import { useAuthStore } from '@/stores/auth'
import { formatDateTime } from '@/utils/format'
import type { ConsoleUser, UserRole } from '@/types'

const auth = useAuthStore()

const loading = ref(false)
const users = ref<ConsoleUser[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(10)
const roleFilter = ref<'' | UserRole>('')
const statusFilter = ref<'' | 'active' | 'inactive'>('')
const keyword = ref('')

const roleTagType: Record<UserRole, 'danger' | 'warning' | 'info'> = {
  admin: 'danger',
  teacher: 'warning',
  student: 'info',
}
const roleLabel: Record<UserRole, string> = {
  admin: '管理员',
  teacher: '教师',
  student: '学生',
}
const roleOptions: Array<{ value: UserRole; label: string }> = [
  { value: 'student', label: '学生' },
  { value: 'teacher', label: '教师' },
  { value: 'admin', label: '管理员' },
]

async function load() {
  loading.value = true
  try {
    const resp = await getConsoleUsers({
      page: page.value,
      pageSize: pageSize.value,
      role: roleFilter.value,
      status: statusFilter.value,
      keyword: keyword.value.trim() || undefined,
    })
    users.value = resp.items
    total.value = resp.total
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '用户列表加载失败')
  } finally {
    loading.value = false
  }
}

function resetAndLoad() {
  page.value = 1
  load()
}

// ---------- 新建账号 ----------
const createVisible = ref(false)
const createSaving = ref(false)
const createForm = reactive({
  username: '',
  password: '',
  displayName: '',
  role: 'student' as UserRole,
  school: '',
  className: '',
})

function openCreate() {
  Object.assign(createForm, {
    username: '',
    password: '',
    displayName: '',
    role: 'student',
    school: '',
    className: '',
  })
  createVisible.value = true
}

async function submitCreate() {
  if (!createForm.username.trim()) {
    ElMessage.warning('请填写用户名')
    return
  }
  if (!createForm.password) {
    ElMessage.warning('请填写初始密码')
    return
  }
  createSaving.value = true
  try {
    await createConsoleUser({
      username: createForm.username.trim(),
      password: createForm.password,
      displayName: createForm.displayName.trim() || undefined,
      role: createForm.role,
      school: createForm.school.trim() || undefined,
      className: createForm.className.trim() || undefined,
    })
    ElMessage.success('账号已创建')
    createVisible.value = false
    resetAndLoad()
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '创建失败')
  } finally {
    createSaving.value = false
  }
}

// ---------- 编辑 ----------
const editVisible = ref(false)
const editSaving = ref(false)
const editingId = ref(0)
const editForm = reactive({
  displayName: '',
  role: 'student' as UserRole,
  school: '',
  className: '',
  isActive: true,
})

function openEdit(row: ConsoleUser) {
  editingId.value = row.id
  Object.assign(editForm, {
    displayName: row.displayName,
    role: row.role,
    school: row.school ?? '',
    className: row.className ?? '',
    isActive: row.isActive,
  })
  editVisible.value = true
}

async function submitEdit() {
  editSaving.value = true
  try {
    await updateConsoleUser(editingId.value, {
      displayName: editForm.displayName.trim(),
      role: editForm.role,
      school: editForm.school.trim(),
      className: editForm.className.trim(),
      isActive: editForm.isActive,
    })
    ElMessage.success('用户信息已更新')
    editVisible.value = false
    load()
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '更新失败')
  } finally {
    editSaving.value = false
  }
}

// ---------- 停用开关：乐观更新 + 失败回滚（后端禁止自停用） ----------
async function onActiveChange(row: ConsoleUser, next: boolean) {
  const previous = row.isActive
  row.isActive = next
  try {
    await updateConsoleUser(row.id, { isActive: next })
    ElMessage.success(next ? `已启用 ${row.displayName}` : `已停用 ${row.displayName}`)
  } catch (err) {
    row.isActive = previous
    ElMessage.error((err as { message?: string })?.message ?? '操作失败，已恢复原状态')
  }
}

function isSelf(row: ConsoleUser): boolean {
  return auth.user?.id === row.id
}

onMounted(load)
</script>

<template>
  <div>
    <header class="cs-page-head">
      <div>
        <h2 class="cs-page-head__title">用户管理</h2>
        <p class="cs-page-head__desc">
          管理全站账号与角色分配。管理员账号仅能在此创建，角色变更与停用均会写入审计日志。
        </p>
      </div>
      <el-button type="primary" @click="openCreate">新建账号</el-button>
    </header>

    <el-card shadow="never">
      <div class="cs-toolbar">
        <el-select v-model="roleFilter" placeholder="全部角色" clearable size="small" style="width: 130px"
                   @change="resetAndLoad">
          <el-option v-for="opt in roleOptions" :key="opt.value" :label="opt.label" :value="opt.value" />
        </el-select>
        <el-select v-model="statusFilter" placeholder="全部状态" clearable size="small" style="width: 130px"
                   @change="resetAndLoad">
          <el-option label="启用中" value="active" />
          <el-option label="已停用" value="inactive" />
        </el-select>
        <el-input
          v-model="keyword"
          size="small"
          placeholder="搜索用户名/姓名"
          clearable
          style="width: 220px"
          @keyup.enter="resetAndLoad"
          @clear="resetAndLoad"
        />
        <el-button size="small" @click="resetAndLoad">查询</el-button>
        <span class="cs-toolbar__spacer" />
        <el-button size="small" @click="load">刷新</el-button>
      </div>

      <el-table v-ink-loading="loading" :data="users" row-key="id">
        <el-table-column label="用户" min-width="200">
          <template #default="{ row }">
            <div class="user-cell">
              <p class="user-cell__name">{{ row.displayName }}</p>
              <span class="user-cell__username">@{{ row.username }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="角色" width="100">
          <template #default="{ row }">
            <el-tag size="small" :type="roleTagType[row.role as UserRole]">
              {{ roleLabel[row.role as UserRole] }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="school" label="学校" min-width="170" show-overflow-tooltip>
          <template #default="{ row }">{{ row.school || '—' }}</template>
        </el-table-column>
        <el-table-column label="班级" width="140">
          <template #default="{ row }">{{ row.className || '—' }}</template>
        </el-table-column>
        <el-table-column label="状态" width="100" align="center">
          <template #default="{ row }">
            <el-switch
              :model-value="row.isActive"
              :disabled="isSelf(row as ConsoleUser)"
              inline-prompt
              active-text="启"
              inactive-text="停"
              @change="(val) => onActiveChange(row as ConsoleUser, Boolean(val))"
            />
          </template>
        </el-table-column>
        <el-table-column label="演示数据" width="100" align="center">
          <template #default="{ row }">
            <el-tag v-if="row.isSynthetic" size="small" type="info">合成</el-tag>
            <span v-else>—</span>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" width="170">
          <template #default="{ row }">{{ formatDateTime(row.createdAt) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="90" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openEdit(row as ConsoleUser)">编辑</el-button>
          </template>
        </el-table-column>
        <template #empty>暂无符合条件的用户</template>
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

    <!-- 新建账号 -->
    <el-dialog v-model="createVisible" title="新建账号" width="460px">
      <el-form label-position="top">
        <el-form-item label="用户名" required>
          <el-input v-model="createForm.username" placeholder="登录用户名，创建后不可改" />
        </el-form-item>
        <el-form-item label="初始密码" required>
          <el-input v-model="createForm.password" type="password" show-password placeholder="至少 8 位" />
        </el-form-item>
        <el-form-item label="姓名">
          <el-input v-model="createForm.displayName" placeholder="留空则默认取用户名" />
        </el-form-item>
        <el-form-item label="角色">
          <el-select v-model="createForm.role" style="width: 100%">
            <el-option v-for="opt in roleOptions" :key="opt.value" :label="opt.label" :value="opt.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="学校">
          <el-input v-model="createForm.school" placeholder="选填" />
        </el-form-item>
        <el-form-item label="班级">
          <el-input v-model="createForm.className" placeholder="选填，学生账号建议填写" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="createVisible = false">取消</el-button>
        <el-button type="primary" :loading="createSaving" @click="submitCreate">创建</el-button>
      </template>
    </el-dialog>

    <!-- 编辑账号 -->
    <el-dialog v-model="editVisible" title="编辑账号" width="460px">
      <el-form label-position="top">
        <el-form-item label="姓名">
          <el-input v-model="editForm.displayName" />
        </el-form-item>
        <el-form-item label="角色">
          <el-select v-model="editForm.role" style="width: 100%"
                     :disabled="auth.user?.id === editingId">
            <el-option v-for="opt in roleOptions" :key="opt.value" :label="opt.label" :value="opt.value" />
          </el-select>
          <p v-if="auth.user?.id === editingId" class="self-hint">当前登录账号不可变更自己的管理员角色</p>
        </el-form-item>
        <el-form-item label="学校">
          <el-input v-model="editForm.school" />
        </el-form-item>
        <el-form-item label="班级">
          <el-input v-model="editForm.className" />
        </el-form-item>
        <el-form-item label="账号状态">
          <el-switch
            v-model="editForm.isActive"
            :disabled="auth.user?.id === editingId"
            active-text="启用"
            inactive-text="停用"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editVisible = false">取消</el-button>
        <el-button type="primary" :loading="editSaving" @click="submitEdit">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use './console-shared' as *;

.user-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;

  &__name {
    font-size: $fs-sm;
    font-weight: 600;
    color: $color-ink-800;
  }

  &__username {
    font-size: $fs-xs;
    color: $color-ink-400;
  }
}

.self-hint {
  margin-top: 4px;
  font-size: $fs-xs;
  color: $color-cinnabar-600;
}

.pager {
  display: flex;
  justify-content: flex-end;
  margin-top: $sp-4;
}
</style>
