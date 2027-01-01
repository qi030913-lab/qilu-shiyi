<script setup lang="ts">
// 班级管理：建班（邀请码）+ 带班卡片 + 学生明细抽屉（事件/作品计数，可跳教学数据看画像）
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import InkIcon from '@/components/common/InkIcon.vue'
import { createClass, getClasses, getClassStudents, refreshInviteCode } from '@/api/workspace'
import { useAuthStore } from '@/stores/auth'
import type { ClassCreated, ClassInfo, StudentBrief } from '@/types'

const router = useRouter()
const auth = useAuthStore()
const loading = ref(true)
const classes = ref<ClassInfo[]>([])
const drawerOpen = ref(false)
const drawerClass = ref<ClassInfo | null>(null)
const students = ref<StudentBrief[]>([])
const studentsLoading = ref(false)

// ---------- 建班 ----------
const createVisible = ref(false)
const createSaving = ref(false)
const createForm = reactive({ name: '', school: '' })
const created = ref<ClassCreated | null>(null)

function openCreate() {
  createForm.name = ''
  createForm.school = auth.user?.school ?? ''
  created.value = null
  createVisible.value = true
}

async function submitCreate() {
  if (!createForm.name.trim()) {
    ElMessage.warning('请填写班级名称')
    return
  }
  createSaving.value = true
  try {
    created.value = await createClass({
      name: createForm.name.trim(),
      school: createForm.school.trim() || undefined,
    })
    ElMessage.success('班级创建成功，把邀请码发给学生即可入班')
    classes.value = await getClasses()
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '班级创建失败')
  } finally {
    createSaving.value = false
  }
}

async function copyText(text: string, tip = '已复制') {
  try {
    await navigator.clipboard.writeText(text)
    ElMessage.success(tip)
  } catch {
    ElMessage.warning(`复制失败，请手动复制：${text}`)
  }
}

async function resetCode(clazz: ClassInfo) {
  try {
    const res = await refreshInviteCode(clazz.id)
    clazz.inviteCode = res.inviteCode
    ElMessage.success('邀请码已重置，旧邀请码立即失效')
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '邀请码重置失败')
  }
}

async function openStudents(clazz: ClassInfo) {
  drawerClass.value = clazz
  drawerOpen.value = true
  studentsLoading.value = true
  students.value = []
  try {
    students.value = await getClassStudents(clazz.id)
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '学生明细加载失败')
  } finally {
    studentsLoading.value = false
  }
}

function openProfile(student: StudentBrief) {
  if (!drawerClass.value) return
  router.push({
    path: '/workspace/teaching-data',
    query: { classId: drawerClass.value.id, studentId: student.id },
  })
}

onMounted(async () => {
  try {
    classes.value = await getClasses()
  } catch (err) {
    ElMessage.error((err as { message?: string })?.message ?? '班级列表加载失败')
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div v-ink-loading="loading">
    <header class="ws-page-head">
      <div>
        <h2 class="ws-page-head__title">班级管理</h2>
        <p class="ws-page-head__desc">创建班级后把邀请码发给学生，学生凭码入班后方可发布作品。</p>
      </div>
      <el-button type="primary" @click="openCreate">+ 创建班级</el-button>
    </header>

    <section class="class-grid">
      <el-card v-for="clazz in classes" :key="clazz.id" class="class-card" shadow="hover">
        <div class="class-card__head">
          <span class="class-card__icon"><InkIcon name="school" :size="22" /></span>
          <div>
            <h3>{{ clazz.name }}</h3>
            <p>{{ clazz.school }}</p>
          </div>
        </div>
        <dl class="class-card__meta">
          <div>
            <dt>带班教师</dt>
            <dd>{{ clazz.teacherName || '—' }}</dd>
          </div>
          <div>
            <dt>学生人数</dt>
            <dd class="accent">{{ clazz.studentCount }} 人</dd>
          </div>
        </dl>
        <div v-if="clazz.inviteCode" class="class-card__invite">
          <span class="invite-code">{{ clazz.inviteCode }}</span>
          <span class="invite-actions">
            <el-button link type="primary" size="small" @click="copyText(clazz.inviteCode!, '邀请码已复制')">复制</el-button>
            <el-button link size="small" @click="resetCode(clazz)">重置</el-button>
          </span>
        </div>
        <el-button type="primary" plain class="class-card__btn" @click="openStudents(clazz)">
          查看学生
        </el-button>
      </el-card>
    </section>

    <!-- 创建班级 -->
    <el-dialog v-model="createVisible" title="创建班级" width="460px">
      <el-form v-if="!created" label-position="top">
        <el-form-item label="班级名称" required>
          <el-input v-model="createForm.name" placeholder="如：高一（3）班" maxlength="64" />
        </el-form-item>
        <el-form-item label="学校">
          <el-input v-model="createForm.school" placeholder="默认取你档案中的学校，可修改" maxlength="128" />
        </el-form-item>
        <p class="create-tip">创建成功后自动生成入班邀请码，学生凭码入班并同步学校/班级归属。</p>
      </el-form>
      <div v-else class="invite-result">
        <p class="invite-result__title">「{{ created.name }}」创建成功</p>
        <p class="invite-result__desc">请把下方邀请码发给学生，学生在“我的工作台 → 我的班级”凭码入班。</p>
        <div class="invite-result__code">
          <span class="invite-code invite-code--lg">{{ created.inviteCode }}</span>
          <el-button type="primary" size="small" @click="copyText(created.inviteCode)">复制邀请码</el-button>
        </div>
      </div>
      <template #footer>
        <template v-if="!created">
          <el-button @click="createVisible = false">取消</el-button>
          <el-button type="primary" :loading="createSaving" @click="submitCreate">创建</el-button>
        </template>
        <el-button v-else type="primary" @click="createVisible = false">完成</el-button>
      </template>
    </el-dialog>

    <el-drawer v-model="drawerOpen" :title="drawerClass?.name ?? '学生明细'" size="560px">
      <p v-if="drawerClass" class="drawer-sub">{{ drawerClass.school }} · 班主任 {{ drawerClass.teacherName }}</p>
      <el-table v-ink-loading="studentsLoading" :data="students" row-key="id">
        <el-table-column prop="displayName" label="姓名" width="110" />
        <el-table-column prop="username" label="账号" min-width="150" show-overflow-tooltip />
        <el-table-column label="学习事件" width="100" align="center">
          <template #default="{ row }">{{ row.eventCount }}</template>
        </el-table-column>
        <el-table-column label="作品数" width="90" align="center">
          <template #default="{ row }">{{ row.workCount }}</template>
        </el-table-column>
        <el-table-column label="操作" width="96" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="openProfile(row as StudentBrief)">画像</el-button>
          </template>
        </el-table-column>
        <template #empty>该班级暂无学生</template>
      </el-table>
    </el-drawer>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;
@use './workspace-shared' as *;

.class-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 14px;
}

.class-card {
  background: rgba(255, 254, 251, 0.95);
  border: $border-light;
  border-radius: $radius-lg;
  box-shadow: $shadow-xs;
  transition: transform $transition-base, box-shadow $transition-base;

  &:hover {
    transform: translateY(-3px);
    box-shadow: $shadow-base;
  }

  &__head {
    display: flex;
    gap: 12px;
    align-items: center;
    margin-bottom: $sp-4;

    h3 {
      font-size: 15px;
      font-weight: 800;
      color: $color-ink-900;
    }

    p {
      font-size: 11.5px;
      color: $color-ink-500;
      margin-top: 2px;
    }
  }

  &__icon {
    width: 46px;
    height: 46px;
    border-radius: $radius-base;
    background: linear-gradient(145deg, #4d88ae, #1f557a);
    color: #fff;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  &__meta {
    display: flex;
    justify-content: space-between;
    padding: $sp-3 0;
    border-top: $border-light;
    border-bottom: $border-light;
    margin-bottom: $sp-4;

    dt {
      font-size: $fs-xs;
      color: $color-ink-400;
      margin-bottom: 2px;
    }

    dd {
      font-size: $fs-base;
      color: $color-ink-800;
      font-weight: 600;

      &.accent {
        color: $color-primary-700;
      }
    }
  }

  &__btn {
    width: 100%;
  }

  &__invite {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: $sp-3;
    padding: 6px 10px;
    background: rgba(31, 85, 122, 0.06);
    border: 1px dashed rgba(31, 85, 122, 0.3);
    border-radius: $radius-base;
  }
}

.invite-code {
  font-family: var(--font-mono, monospace);
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 2px;
  color: $color-primary-700;

  &--lg {
    font-size: 22px;
    letter-spacing: 4px;
  }
}

.invite-actions {
  display: inline-flex;
  align-items: center;
}

.create-tip {
  margin: 0;
  font-size: 12px;
  line-height: 1.7;
  color: $color-ink-500;
}

.invite-result {
  text-align: left;

  &__title {
    margin: 0 0 6px;
    font-size: 15px;
    font-weight: 700;
    color: $color-ink-900;
  }

  &__desc {
    margin: 0 0 $sp-4;
    font-size: 13px;
    line-height: 1.7;
    color: $color-ink-500;
  }

  &__code {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: $sp-3 $sp-4;
    background: rgba(31, 85, 122, 0.06);
    border: 1px dashed rgba(31, 85, 122, 0.35);
    border-radius: $radius-base;
  }
}

.drawer-sub {
  font-size: $fs-sm;
  color: $color-ink-500;
  margin-bottom: $sp-4;
}

@include respond-to(tablet) {
  .class-grid {
    grid-template-columns: 1fr;
    gap: 12px;
  }
}
</style>
