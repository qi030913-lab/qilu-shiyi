<script setup lang="ts">
// 控制台首页：仅呈现全站规模六卡；待办审核与审计留痕属教师工作台职责，控制台不展示
import { computed, onMounted, ref } from 'vue'
import InkIcon from '@/components/common/InkIcon.vue'
import { getConsoleSummary } from '@/api/console'
import type { ConsoleSummary } from '@/types'

const loading = ref(true)
const summary = ref<ConsoleSummary | null>(null)

interface StatCard {
  key: keyof ConsoleSummary
  label: string
  value: number
  icon: string
  tone: '' | 'jade' | 'cinnabar' | 'ochre'
}

const scaleCards = computed<StatCard[]>(() => [
  { key: 'users', label: '全站用户', value: summary.value?.users ?? 0, icon: 'users', tone: '' },
  { key: 'students', label: '学生', value: summary.value?.students ?? 0, icon: 'users', tone: 'jade' },
  { key: 'teachers', label: '教师', value: summary.value?.teachers ?? 0, icon: 'school', tone: 'jade' },
  { key: 'admins', label: '管理员', value: summary.value?.admins ?? 0, icon: 'seal', tone: 'cinnabar' },
  { key: 'entries', label: '文化条目', value: summary.value?.entries ?? 0, icon: 'book', tone: '' },
  { key: 'works', label: '学生作品', value: summary.value?.works ?? 0, icon: 'image', tone: '' },
])

onMounted(async () => {
  try {
    summary.value = await getConsoleSummary()
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div v-ink-loading="loading" class="cs-summary">
    <header class="cs-page-head">
      <div>
        <h2 class="cs-page-head__title">控制台首页</h2>
        <p class="cs-page-head__desc">全站用户规模、内容存量与角色分布一览，数据随平台运营动作实时更新。</p>
      </div>
    </header>

    <h3 class="cs-section-title">平台规模</h3>
    <section class="cs-stat-grid">
      <div v-for="card in scaleCards" :key="card.key" class="cs-stat-card">
        <span class="cs-stat-card__top">
          <span :class="['cs-stat-card__icon', card.tone && `cs-stat-card__icon--${card.tone}`]">
            <InkIcon :name="card.icon" :size="19" />
          </span>
        </span>
        <strong class="cs-stat-card__value">{{ card.value }}</strong>
        <p class="cs-stat-card__label">{{ card.label }}</p>
      </div>
    </section>
  </div>
</template>

<style scoped lang="scss">
@use './console-shared' as *;
</style>
