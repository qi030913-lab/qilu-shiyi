<script setup lang="ts">
// 学生工作台 · 我的作品：审核进度总览页。
// 两类内容合一页——
//  A. 条目投稿（发布作品页提交，POST /entries）：待审核/已发布/已驳回的审核进度跟踪；
//  B. 创作作品（getMyWorks）：审核状态 + 教师收录为条目的溯源标识（entryId → /entries/:id）。
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { getMySubmissions, getMyWorks } from '@/api/profile'
import { workTypeLabels } from '@/constants/labels'
import type { EntrySummary, Work } from '@/types'
import InkButton from '@/components/ink/InkButton.vue'
import InkIcon from '@/components/common/InkIcon.vue'
import InkSkeleton from '@/components/ink/InkSkeleton.vue'
import EmptyState from '@/components/ink/EmptyState.vue'

const router = useRouter()

const submissions = ref<EntrySummary[]>([])
const submissionsTotal = ref(0)
const works = ref<Work[]>([])
const worksTotal = ref(0)
const loading = ref(false)

// 状态徽章文案与色调：与工作台首页/个人中心同一口径
const statusMeta: Record<string, { label: string; cls: string }> = {
  draft: { label: '草稿', cls: 'is-pending' },
  pending: { label: '待审核', cls: 'is-pending' },
  approved: { label: '待收录', cls: 'is-pending' },
  published: { label: '已发布', cls: 'is-published' },
  featured: { label: '已精选', cls: 'is-published' },
  rejected: { label: '已驳回', cls: 'is-rejected' },
}
const statusOf = (s: string) => statusMeta[s] ?? { label: s, cls: 'is-pending' }

// ---------- 概览统计：审核进度四指标 ----------
const pendingCount = computed(
  () =>
    submissions.value.filter((e) => e.status === 'pending' || e.status === 'draft').length +
    works.value.filter((w) => w.status === 'pending' || w.status === 'draft').length,
)
const publishedCount = computed(
  () =>
    submissions.value.filter((e) => e.status === 'published' || e.status === 'featured').length +
    works.value.filter((w) => w.status === 'published' || w.status === 'featured').length,
)
// 已收录为条目：教师"添加到条目"后的作品（新投稿本身即条目，不计入此项）
const convertedWorks = computed(() => works.value.filter((w) => w.entryId))
const allCount = computed(() => submissionsTotal.value + worksTotal.value)

async function load() {
  loading.value = true
  try {
    const [subResp, workResp] = await Promise.all([
      getMySubmissions({ page: 1, pageSize: 50 }),
      getMyWorks({ page: 1, pageSize: 50 }),
    ])
    submissions.value = subResp.items
    submissionsTotal.value = subResp.total
    works.value = workResp.items
    worksTotal.value = workResp.total
  } finally {
    loading.value = false
  }
}

function goPublish() {
  router.push('/studio/publish')
}
function dateOf(s: string) {
  return s?.slice(0, 10) ?? ''
}

onMounted(load)
</script>

<template>
  <div class="studio-page">
    <!-- 紧凑页头：标题 + 汇总 + 操作 -->
    <section class="works-head" aria-label="我的作品页头">
      <div class="works-head__row">
        <h1 class="works-head__title">
          <span class="works-head__icon"><InkIcon name="doc" :size="24" /></span>
          我的作品
          <span class="works-head__count">共 {{ allCount }} 件</span>
        </h1>
        <div class="works-head__actions">
          <InkButton variant="ghost" size="sm" @click="load">
            <InkIcon name="refresh" :size="14" /> 刷新
          </InkButton>
          <InkButton size="sm" class="works-head__publish" @click="goPublish">
            <InkIcon name="send" :size="14" /> 发布作品
          </InkButton>
        </div>
      </div>
    </section>

    <!-- 审核进度概览卡 -->
    <section class="stat-cards" aria-label="审核进度概览">
      <div class="stat-card">
        <span class="stat-card__num">{{ allCount }}</span>
        <span class="stat-card__label">全部投稿</span>
      </div>
      <div class="stat-card stat-card--pending">
        <span class="stat-card__num">{{ pendingCount }}</span>
        <span class="stat-card__label">待审核</span>
      </div>
      <div class="stat-card stat-card--published">
        <span class="stat-card__num">{{ publishedCount }}</span>
        <span class="stat-card__label">已发布</span>
      </div>
      <div class="stat-card stat-card--converted">
        <span class="stat-card__num">{{ convertedWorks.length }}</span>
        <span class="stat-card__label">已收录为条目</span>
      </div>
    </section>

    <div v-if="loading" class="works-skel" aria-hidden="true">
      <InkSkeleton v-for="i in 4" :key="i" height="72px" width="100%" radius="10px" class="works-skel__row" />
    </div>

    <template v-else>
      <!-- A. 条目投稿：审核进度跟踪 -->
      <section class="works-group" aria-label="条目投稿进度">
        <h2 class="works-group__title">
          <InkIcon name="book" :size="16" /> 条目投稿
          <span class="works-group__count">{{ submissionsTotal }}</span>
        </h2>
        <EmptyState
          v-if="submissions.length === 0 && works.length === 0"
          text="还没有投稿，点「发布作品」开始创作"
          hint="记录家乡的文化记忆，教师审核通过后收入齐鲁拾遗条目库"
        >
          <template #action>
            <InkButton @click="goPublish"><InkIcon name="send" :size="16" /> 发布作品</InkButton>
          </template>
        </EmptyState>
        <p v-else-if="submissions.length === 0" class="works-group__empty">暂无条目投稿</p>
        <ul v-else class="studio-list">
          <li
            v-for="e in submissions"
            :key="`e-${e.id}`"
            class="studio-item studio-item--link"
            role="link"
            tabindex="0"
            @click="router.push(`/entries/${e.id}`)"
            @keydown.enter="router.push(`/entries/${e.id}`)"
          >
            <img v-if="e.cover" :src="e.cover" class="studio-item__cover" :alt="e.title" loading="lazy" />
            <span v-else class="studio-item__cover studio-item__cover--ph"><InkIcon name="book" :size="22" /></span>
            <div class="studio-item__main">
              <p class="studio-item__title">
                {{ e.title }}
                <span v-if="e.status === 'featured'" class="studio-item__featured"><InkIcon name="star" :size="12" /> 精选</span>
              </p>
              <p class="studio-item__meta">{{ e.categoryLabel }} · {{ e.regionName }} · {{ dateOf(e.updatedAt) }}</p>
            </div>
            <div class="studio-item__side">
              <span v-if="e.status === 'pending'" class="studio-item__hint">教师审核中</span>
              <span v-else-if="e.status === 'approved'" class="studio-item__hint">审核通过，已上学生成果页 · 待教师收录为条目</span>
              <span v-else-if="e.status === 'rejected'" class="studio-item__hint studio-item__hint--danger">审核未通过</span>
              <span v-else-if="e.status === 'published' || e.status === 'featured'" class="studio-item__hint studio-item__hint--ok">已上线条目库</span>
              <span class="studio-item__status" :class="statusOf(e.status).cls">{{ statusOf(e.status).label }}</span>
            </div>
          </li>
        </ul>
      </section>

      <!-- B. 创作作品：状态 + 收录溯源 -->
      <section v-if="works.length > 0" class="works-group" aria-label="我的创作作品">
        <h2 class="works-group__title">
          <InkIcon name="grid" :size="16" /> 创作作品
          <span class="works-group__count">{{ worksTotal }}</span>
        </h2>
        <ul class="studio-list">
          <li
            v-for="w in works"
            :key="`w-${w.id}`"
            class="studio-item studio-item--link"
            role="link"
            tabindex="0"
            @click="router.push(`/works/${w.id}`)"
            @keydown.enter="router.push(`/works/${w.id}`)"
          >
            <img v-if="w.cover" :src="w.cover" class="studio-item__cover" :alt="w.title" loading="lazy" />
            <span v-else class="studio-item__cover studio-item__cover--ph"><InkIcon name="image" :size="22" /></span>
            <div class="studio-item__main">
              <p class="studio-item__title">
                {{ w.title }}
                <span v-if="w.featured" class="studio-item__featured"><InkIcon name="star" :size="12" /> 精选</span>
              </p>
              <p class="studio-item__meta">{{ workTypeLabels[w.workType] }} · {{ dateOf(w.createdAt) }} · {{ w.likeCount }} 赞</p>
            </div>
            <div class="studio-item__side">
              <span
                v-if="w.entryId && (w.entryStatus === 'published' || w.entryStatus === 'featured')"
                class="studio-item__converted"
                @click.stop="router.push(`/entries/${w.entryId}`)"
              >
                <InkIcon name="book" :size="12" /> 已收录为条目
              </span>
              <span v-else-if="w.entryId && w.entryStatus === 'approved'" class="studio-item__hint">待教师收录为条目</span>
              <span v-if="w.status === 'pending'" class="studio-item__hint">教师审核中</span>
              <span v-else-if="w.status === 'rejected'" class="studio-item__hint studio-item__hint--danger">审核未通过</span>
              <span class="studio-item__status" :class="statusOf(w.status).cls">{{ statusOf(w.status).label }}</span>
            </div>
          </li>
        </ul>
      </section>
    </template>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.studio-page {
  padding-bottom: $sp-8;
}

.works-head {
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

  &__count {
    padding: 2px 12px;
    border-radius: $radius-pill;
    background: rgba(31, 85, 122, 0.08);
    font-size: 13px;
    font-weight: 600;
    color: $color-ink-600;
  }

  &__actions {
    display: flex;
    align-items: center;
    gap: $sp-2;
    margin-left: auto;
    flex: none;
  }
}

// ---------- 审核进度概览卡 ----------
.stat-cards {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: $sp-3;
  margin-top: $sp-5;
}

.stat-card {
  padding: $sp-3 $sp-4;
  background: rgba(255, 255, 255, 0.9);
  border: 1px solid rgba(31, 85, 122, 0.16);
  border-radius: 12px;
  display: flex;
  align-items: baseline;
  gap: $sp-2;

  &__num {
    font-size: 22px;
    font-weight: 700;
    color: $color-ink-900;
  }

  &__label {
    font-size: 13px;
    color: $color-ink-500;
  }

  &--pending .stat-card__num {
    color: #8a6d2b;
  }

  &--published .stat-card__num {
    color: #2f6d4f;
  }

  &--converted .stat-card__num {
    color: $color-primary-600;
  }
}

.works-group {
  margin-top: $sp-6;

  &__title {
    display: flex;
    align-items: center;
    gap: $sp-2;
    margin: 0 0 $sp-3;
    font-size: 17px;
    font-weight: 700;
    color: $color-ink-900;
  }

  &__count {
    padding: 1px 10px;
    border-radius: $radius-pill;
    background: rgba(31, 85, 122, 0.08);
    font-size: 12.5px;
    font-weight: 600;
    color: $color-ink-600;
  }

  &__empty {
    margin: 0;
    padding: $sp-4;
    font-size: 13.5px;
    color: $color-ink-400;
    background: rgba(255, 255, 255, 0.7);
    border: 1px dashed rgba(31, 85, 122, 0.2);
    border-radius: 12px;
  }
}

.works-skel {
  display: flex;
  flex-direction: column;
  gap: $sp-3;
  margin-top: $sp-5;
}

.studio-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: $sp-3;
}

.studio-item {
  display: flex;
  align-items: center;
  gap: $sp-3;
  padding: $sp-3 $sp-4;
  background: rgba(255, 255, 255, 0.9);
  border: 1px solid rgba(31, 85, 122, 0.16);
  border-radius: 12px;

  &--link {
    cursor: pointer;
    transition: border-color 0.2s, transform 0.2s;

    &:hover {
      border-color: rgba(31, 85, 122, 0.45);
      transform: translateY(-1px);
    }
  }

  &__cover {
    width: 72px;
    height: 54px;
    flex: none;
    border-radius: 8px;
    object-fit: cover;

    &--ph {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background: rgba(31, 85, 122, 0.08);
      color: $color-primary-400;
    }
  }

  &__main {
    flex: 1;
    min-width: 0;
  }

  &__title {
    display: flex;
    align-items: center;
    gap: $sp-2;
    margin: 0;
    font-size: 15px;
    font-weight: 600;
    color: $color-ink-900;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__featured {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    padding: 1px 8px;
    border-radius: $radius-pill;
    background: rgba(176, 141, 61, 0.14);
    color: #8a6d2b;
    font-size: 12px;
    font-weight: 600;
    flex: none;
  }

  &__meta {
    margin: 4px 0 0;
    font-size: 13px;
    color: $color-ink-500;
  }

  &__side {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 4px;
    flex: none;
  }

  &__hint {
    font-size: 12px;
    color: $color-ink-400;

    &--ok {
      color: #2f6d4f;
    }

    &--danger {
      color: #9a3c30;
    }
  }

  &__converted {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    padding: 2px 10px;
    border-radius: $radius-pill;
    background: rgba(31, 85, 122, 0.1);
    color: $color-primary-700;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;

    &:hover {
      background: rgba(31, 85, 122, 0.18);
    }
  }

  &__status {
    padding: 3px 12px;
    border-radius: $radius-pill;
    font-size: 12.5px;
    font-weight: 600;

    &.is-pending {
      background: rgba(176, 141, 61, 0.14);
      color: #8a6d2b;
    }

    &.is-published {
      background: rgba(58, 125, 89, 0.14);
      color: #2f6d4f;
    }

    &.is-rejected {
      background: rgba(154, 60, 48, 0.12);
      color: #9a3c30;
    }
  }
}

@include respond-to(phone) {
  .works-head {
    &__row {
      flex-direction: column;
      align-items: flex-start;
    }

    &__actions {
      margin-left: 0;
    }
  }

  .stat-cards {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .studio-item {
    flex-wrap: wrap;
  }
}
</style>
