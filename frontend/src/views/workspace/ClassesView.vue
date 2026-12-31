<script setup lang="ts">
// 班级管理：带班卡片 + 学生明细抽屉（事件/作品计数，可跳教学数据看画像）
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import InkIcon from '@/components/common/InkIcon.vue'
import { getClasses, getClassStudents } from '@/api/workspace'
import type { ClassInfo, StudentBrief } from '@/types'

const router = useRouter()
const loading = ref(true)
const classes = ref<ClassInfo[]>([])
const drawerOpen = ref(false)
const drawerClass = ref<ClassInfo | null>(null)
const students = ref<StudentBrief[]>([])
const studentsLoading = ref(false)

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
        <p class="ws-page-head__desc">查看带班信息与学生行为数据，关注名单与学习画像在教学数据页联动。</p>
      </div>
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
        <el-button type="primary" plain class="class-card__btn" @click="openStudents(clazz)">
          查看学生
        </el-button>
      </el-card>
    </section>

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
