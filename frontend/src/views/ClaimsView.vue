<script setup lang="ts">
// 素材认领（补页）：开放续写条目认领，填写续写计划后 POST /entries/:id/claims 落审核流
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import PageHero from '@/components/ink/PageHero.vue'
import InkButton from '@/components/ink/InkButton.vue'
import InkInput from '@/components/ink/InkInput.vue'
import InkModal from '@/components/ink/InkModal.vue'
import InkIcon from '@/components/common/InkIcon.vue'
import EntryCard from '@/components/common/EntryCard.vue'
import EntryCardSkeleton from '@/components/common/EntryCardSkeleton.vue'
import EmptyState from '@/components/ink/EmptyState.vue'
import { createClaim, listClaims, listEntries, type ClaimItem } from '@/api/entry'
import { useAuthStore } from '@/stores/auth'
import { useCommonStore } from '@/stores/common'
import type { EntrySummary } from '@/types'

const MAX_ACTIVE_CLAIMS = 3

const router = useRouter()
const auth = useAuthStore()
const common = useCommonStore()

const loading = ref(true)
const entries = ref<EntrySummary[]>([])
const claims = ref<ClaimItem[]>([])
const claimedIds = computed(() => new Set(claims.value.map((c) => c.entryId)))
const activeCount = computed(
  () => claims.value.filter((c) => c.status === 'pending' || c.status === 'approved').length,
)

// 认领理由弹窗
const showClaimDialog = ref(false)
const claimTarget = ref<EntrySummary | null>(null)
const claimReason = ref('')
const reasonError = ref('')
const claimSubmitting = ref(false)

const flowSteps = [
  { icon: 'compass', title: '选择条目', desc: '挑选开放续写的文化条目' },
  { icon: 'edit', title: '提交认领', desc: '说明你的续写计划' },
  { icon: 'seal', title: '教师审核', desc: '校本教师确认协作资格' },
  { icon: 'share', title: '协作续写', desc: '与社区共同完善条目' },
]

onMounted(async () => {
  try {
    const [page, myClaims] = await Promise.all([
      listEntries({ page: 1, pageSize: 12, status: 'continuation' }),
      // 未登录或无认领记录时回落空集，不影响条目列表渲染
      auth.isLoggedIn ? listClaims().catch(() => []) : Promise.resolve([]),
    ])
    entries.value = page.items
    claims.value = myClaims
  } finally {
    loading.value = false
  }
})

function claim(entry: EntrySummary) {
  if (!auth.isLoggedIn) {
    common.showToast('请先登录后再认领续写任务', 'info')
    router.push({ path: '/login', query: { redirect: '/claims' } })
    return
  }
  if (auth.role !== 'student') {
    common.showToast('续写认领仅对学生账号开放', 'info')
    return
  }
  if (activeCount.value >= MAX_ACTIVE_CLAIMS) {
    common.showToast(`每人最多同时认领 ${MAX_ACTIVE_CLAIMS} 条，请先完成已有认领`, 'info')
    return
  }
  claimTarget.value = entry
  claimReason.value = ''
  reasonError.value = ''
  showClaimDialog.value = true
}

async function submitClaim() {
  if (!claimTarget.value || claimSubmitting.value) return
  if (claimReason.value.trim().length < 10) {
    reasonError.value = '请至少用 10 个字说明你的续写计划'
    return
  }
  claimSubmitting.value = true
  try {
    const created = await createClaim(claimTarget.value.id, claimReason.value.trim())
    claims.value = [...claims.value, created]
    common.showToast(`《${claimTarget.value.title}》认领申请已提交，等待教师审核`, 'success')
    showClaimDialog.value = false
  } catch {
    // 拦截器已统一提示错误
  } finally {
    claimSubmitting.value = false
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
        <p>
          共 {{ entries.length }} 条可认领素材，先到先得，一人可同时认领 {{ MAX_ACTIVE_CLAIMS }} 条
          <span v-if="auth.isLoggedIn" class="claims-head__count">（进行中 {{ activeCount }}/{{ MAX_ACTIVE_CLAIMS }}）</span>
        </p>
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

    <InkModal v-model="showClaimDialog" title="认领续写" width="560px">
      <div v-if="claimTarget" class="claim-dialog">
        <p class="claim-dialog__entry">认领条目：《{{ claimTarget.title }}》</p>
        <label class="claim-dialog__field">
          <span class="claim-dialog__label">你的续写计划（至少 10 字）</span>
          <InkInput
            v-model="claimReason"
            type="textarea"
            :rows="4"
            placeholder="说明你打算如何续写这条条目，如田野调查、资料补充、访谈计划等"
            :error="reasonError"
            @update:model-value="reasonError = ''"
          />
        </label>
        <p class="claim-dialog__tip">提交后由校本教师审核协作资格，通过后即可参与续写。</p>
      </div>
      <template #footer>
        <InkButton variant="outline" @click="showClaimDialog = false">取消</InkButton>
        <InkButton :disabled="claimSubmitting" @click="submitClaim">
          {{ claimSubmitting ? '提交中…' : '提交认领' }}
        </InkButton>
      </template>
    </InkModal>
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
  &__count {
    color: $color-primary-600;
  }
}

.claim-dialog {
  &__entry {
    font-size: $fs-base;
    color: $color-ink-800;
    margin-bottom: $sp-4;
  }
  &__field {
    display: block;
  }
  &__label {
    display: block;
    margin-bottom: $sp-2;
    font-size: $fs-sm;
    color: $color-ink-700;
  }
  &__tip {
    margin-top: $sp-3;
    font-size: 12px;
    color: $color-ink-400;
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
