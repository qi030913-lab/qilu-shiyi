<script setup lang="ts">
// 素材认领（补页）：开放续写条目认领，POST /entries/:id/claims 落审核流
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import PageHero from '@/components/ink/PageHero.vue'
import InkButton from '@/components/ink/InkButton.vue'
import InkIcon from '@/components/common/InkIcon.vue'
import EntryCard from '@/components/common/EntryCard.vue'
import EntryCardSkeleton from '@/components/common/EntryCardSkeleton.vue'
import EmptyState from '@/components/ink/EmptyState.vue'
import { createClaim, listClaims, listEntries } from '@/api/entry'
import { useAuthStore } from '@/stores/auth'
import { useCommonStore } from '@/stores/common'
import type { EntrySummary } from '@/types'

const router = useRouter()
const auth = useAuthStore()
const common = useCommonStore()

const loading = ref(true)
const entries = ref<EntrySummary[]>([])
const claimedIds = ref<Set<number>>(new Set())

const flowSteps = [
  { icon: 'compass', title: '选择条目', desc: '挑选开放续写的文化条目' },
  { icon: 'edit', title: '提交认领', desc: '说明你的续写计划' },
  { icon: 'seal', title: '教师审核', desc: '校本教师确认协作资格' },
  { icon: 'share', title: '协作续写', desc: '与社区共同完善条目' },
]

onMounted(async () => {
  try {
    const [page, claims] = await Promise.all([
      listEntries({ page: 1, pageSize: 12, status: 'continuation' }),
      // 未登录或无认领记录时回落空集，不影响条目列表渲染
      auth.isLoggedIn ? listClaims().catch(() => []) : Promise.resolve([]),
    ])
    entries.value = page.items
    claimedIds.value = new Set(claims.map((c) => c.entryId))
  } finally {
    loading.value = false
  }
})

async function claim(entry: EntrySummary) {
  if (!auth.isLoggedIn) {
    common.showToast('请先登录后再认领续写任务', 'info')
    router.push({ path: '/login', query: { redirect: '/claims' } })
    return
  }
  if (auth.role !== 'student') {
    common.showToast('续写认领仅对学生账号开放', 'info')
    return
  }
  try {
    await createClaim(entry.id, '希望参与该条目的田野续写与资料补充')
    claimedIds.value = new Set(claimedIds.value).add(entry.id)
    common.showToast(`《${entry.title}》认领申请已提交，等待教师审核`, 'success')
  } catch (err) {
    common.showToast((err as { message?: string }).message ?? '认领提交失败，请稍后重试', 'error')
  }
}
</script>

<template>
  <div>
    <PageHero compact title="素材认领" subtitle="认领一条开放续写的文化记忆，让它在你手里继续生长" />

    <section class="container claims-page">
      <!-- 流程说明 -->
      <section class="card flow-card">
        <div v-for="(s, i) in flowSteps" :key="s.title" class="flow-card__item">
          <span class="flow-card__icon"><InkIcon :name="s.icon" :size="22" /></span>
          <div>
            <strong>{{ i + 1 }}. {{ s.title }}</strong>
            <p>{{ s.desc }}</p>
          </div>
          <InkIcon v-if="i < flowSteps.length - 1" name="arrowRight" :size="18" class="flow-card__arrow" />
        </div>
      </section>

      <header class="claims-head">
        <h2 class="brush-title">开放续写的条目</h2>
        <p>共 {{ entries.length }} 条可认领素材，先到先得，一人可同时认领 3 条</p>
      </header>

      <!-- 认领列表骨架：与真实 row 大卡同构，条数 = 请求 pageSize(12) -->
      <div v-if="loading" class="claims-list" aria-hidden="true">
        <EntryCardSkeleton v-for="i in 12" :key="`claim-skel-${i}`" variant="row" />
      </div>
      <EmptyState v-else-if="!entries.length" text="暂无可认领的开放条目" hint="新的田野素材正在整理中，稍后再来看看" />

      <div v-else class="claims-list ink-fade-in">
        <div v-for="entry in entries" :key="entry.id" class="claims-row">
          <EntryCard :entry="entry" variant="row" />
          <div class="claims-row__action">
            <InkButton
              v-if="!claimedIds.has(entry.id)"
              variant="outline"
              @click="claim(entry)"
            >
              <InkIcon name="seal" :size="15" /> 认领续写
            </InkButton>
            <InkButton v-else disabled>
              <InkIcon name="check" :size="15" /> 已申请
            </InkButton>
            <RouterLink :to="`/entries/${entry.id}`" class="claims-row__link">先看看条目</RouterLink>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.claims-page {
  padding-bottom: $sp-12;
}

.flow-card {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: $sp-4;
  padding: $sp-5;
  margin-bottom: $sp-6;

  &__item {
    position: relative;
    display: flex;
    align-items: center;
    gap: $sp-3;
  }

  &__icon {
    flex-shrink: 0;
    width: 46px;
    height: 46px;
    border-radius: 50%;
    @include flex-center;
    color: $color-primary-600;
    background: $color-primary-50;
  }

  strong {
    font-size: $fs-base;
    color: $color-ink-900;
  }
  p {
    margin-top: 2px;
    font-size: $fs-xs;
    color: $color-ink-500;
  }

  &__arrow {
    position: absolute;
    right: -$sp-3;
    top: 50%;
    transform: translateY(-50%);
    color: $color-primary-300;
  }
}

.claims-head {
  margin-bottom: $sp-4;
  h2 {
    font-size: $fs-xl;
    color: $color-primary-800;
  }
  p {
    margin-top: 4px;
    font-size: $fs-sm;
    color: $color-ink-500;
  }
}

.claims-list {
  display: flex;
  flex-direction: column;
  gap: $sp-4;
}

.claims-row {
  position: relative;

  &__action {
    position: absolute;
    right: $sp-5;
    top: 50%;
    transform: translateY(-50%);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: $sp-2;
  }

  &__link {
    font-size: $fs-xs;
    color: $color-primary-600;
    &:hover {
      text-decoration: underline;
    }
  }
}

@include respond-to(lg) {
  .flow-card {
    grid-template-columns: 1fr 1fr;
    .flow-card__arrow {
      display: none;
    }
  }
}

@include respond-to(md) {
  .flow-card {
    grid-template-columns: 1fr;
  }
  .claims-row__action {
    position: static;
    transform: none;
    flex-direction: row;
    justify-content: flex-end;
    margin-top: $sp-3;
  }
}
</style>
