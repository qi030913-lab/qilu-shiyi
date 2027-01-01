<script setup lang="ts">
// 学生工作台首页：欢迎语 + 个人指标概览。我的班级已拆分至侧栏"我的班级"页（/studio/class）。
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { getMyStats, getMyWorks } from '@/api/profile'
import type { MeStats, Work } from '@/types'
import InkButton from '@/components/ink/InkButton.vue'
import InkIcon from '@/components/common/InkIcon.vue'

const auth = useAuthStore()
const router = useRouter()

const stats = ref<MeStats | null>(null)
const works = ref<Work[]>([])
const total = ref(0)
const loading = ref(false)

// 本地统计各审核状态的作品数，供概览卡展示
const statusCounts = computed(() => {
  const c = { pending: 0, published: 0, rejected: 0, draft: 0 }
  for (const w of works.value) {
    if (w.status === 'published' || w.status === 'featured') c.published += 1
    else if (w.status in c) c[w.status as keyof typeof c] += 1
  }
  return c
})

const greetingName = computed(() => auth.user?.displayName || auth.user?.username || '同学')

async function load() {
  loading.value = true
  try {
    const [statsResp, worksResp] = await Promise.all([
      getMyStats(),
      getMyWorks({ page: 1, pageSize: 50 }),
    ])
    stats.value = statsResp
    works.value = worksResp.items
    total.value = worksResp.total
  } finally {
    loading.value = false
  }
}

function goPublish() {
  router.push('/studio/publish')
}

function goWorks() {
  router.push('/studio/works')
}

function goClass() {
  router.push('/studio/class')
}

onMounted(load)
</script>

<template>
  <div class="studio-page">
    <!-- 页头行：欢迎语 + 发布入口（外壳已承载面包屑/Hero，这里保持工作台页的紧凑页头） -->
    <section class="studio-head" aria-label="学生工作台页头">
      <div class="studio-head__row">
        <h1 class="studio-head__title">
          <span class="studio-head__icon"><InkIcon name="school" :size="24" /></span>
          工作台首页
        </h1>
        <p class="studio-head__welcome">
          你好，{{ greetingName }}！在这里发布和管理你的作品，所有作品经教师审核后展示在学生成果页。
        </p>
        <InkButton size="lg" class="studio-head__publish" @click="goPublish">
          <InkIcon name="send" :size="16" /> 发布作品
        </InkButton>
      </div>
    </section>

    <!-- 概览卡：审核状态分布 + 个人指标 -->
    <section class="studio-overview" aria-label="概览">
      <div class="studio-cards">
        <div class="studio-card studio-card--accent">
          <span class="studio-card__num">{{ total }}</span>
          <span class="studio-card__label">作品总数</span>
        </div>
        <div class="studio-card">
          <span class="studio-card__num">{{ statusCounts.published }}</span>
          <span class="studio-card__label">已发布 / 精选</span>
        </div>
        <div class="studio-card">
          <span class="studio-card__num">{{ statusCounts.pending }}</span>
          <span class="studio-card__label">待审核</span>
        </div>
        <div class="studio-card">
          <span class="studio-card__num">{{ statusCounts.rejected }}</span>
          <span class="studio-card__label">已驳回</span>
        </div>
        <div class="studio-card">
          <span class="studio-card__num">{{ stats?.favorites ?? '—' }}</span>
          <span class="studio-card__label">我的收藏</span>
        </div>
        <div class="studio-card">
          <span class="studio-card__num">{{ stats?.comments ?? '—' }}</span>
          <span class="studio-card__label">我的评论</span>
        </div>
      </div>
    </section>

    <!-- 快捷入口：作品列表与我的班级已拆至侧栏独立页 -->
    <section class="studio-quick" aria-label="快捷入口">
      <button type="button" class="studio-quick__item" @click="goClass">
        <InkIcon name="school" :size="18" />
        <span>我的班级（凭邀请码入班）</span>
        <InkIcon name="arrowRight" :size="14" />
      </button>
      <button type="button" class="studio-quick__item" @click="goWorks">
        <InkIcon name="doc" :size="18" />
        <span>查看我的作品（{{ total }} 件）</span>
        <InkIcon name="arrowRight" :size="14" />
      </button>
    </section>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.studio-page {
  padding-bottom: $sp-8;
}

.studio-head {
  padding-top: $sp-6;

  &__row {
    display: flex;
    align-items: center;
    gap: $sp-4;
    flex-wrap: wrap;
  }

  &__title {
    display: inline-flex;
    align-items: center;
    gap: $sp-2;
    margin: 0;
    font-size: 26px;
    font-weight: 700;
    color: $color-ink-900;
  }

  &__icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 44px;
    height: 44px;
    border-radius: 12px;
    background: rgba(31, 85, 122, 0.1);
    color: $color-primary-600;
  }

  &__welcome {
    flex: 1 1 320px;
    margin: 0;
    font-size: 14.5px;
    color: $color-ink-600;
  }

  &__publish {
    flex: none;
  }
}

.studio-overview {
  margin-top: $sp-5;
}

.studio-cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: $sp-3;
}

.studio-card {
  padding: $sp-4;
  background: rgba(255, 255, 255, 0.9);
  border: 1px solid rgba(31, 85, 122, 0.16);
  border-radius: 12px;
  text-align: center;

  &--accent {
    background: rgba(31, 85, 122, 0.08);
    border-color: rgba(31, 85, 122, 0.3);
  }

  &__num {
    display: block;
    font-size: 24px;
    font-weight: 700;
    color: $color-ink-900;
  }

  &__label {
    display: block;
    margin-top: 4px;
    font-size: 13px;
    color: $color-ink-600;
  }
}

.studio-quick {
  margin-top: $sp-6;
  display: flex;
  flex-direction: column;
  gap: $sp-3;

  &__item {
    display: flex;
    align-items: center;
    gap: $sp-3;
    padding: $sp-4 $sp-5;
    background: rgba(255, 255, 255, 0.9);
    border: 1px solid rgba(31, 85, 122, 0.16);
    border-radius: 12px;
    font-size: 15px;
    font-weight: 600;
    color: $color-ink-900;
    cursor: pointer;
    transition: border-color 0.2s ease, transform 0.2s ease;

    &:hover {
      border-color: rgba(31, 85, 122, 0.4);
      transform: translateY(-1px);
    }

    // 右侧箭头推到行尾
    > :last-child {
      margin-left: auto;
    }
  }
}

@include respond-to(phone) {
  .studio-head {
    &__row {
      flex-direction: column;
      align-items: flex-start;
    }
  }

  .studio-item {
    flex-wrap: wrap;
  }
}
</style>
