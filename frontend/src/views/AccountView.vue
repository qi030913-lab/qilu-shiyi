<script setup lang="ts">
// 个人中心（补页）：M1 聚合资料卡、收藏/作品演示数据与快捷入口；真实个人数据在阶段 6 接入
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import PageHero from '@/components/ink/PageHero.vue'
import InkButton from '@/components/ink/InkButton.vue'
import InkIcon from '@/components/common/InkIcon.vue'
import EntryCard from '@/components/common/EntryCard.vue'
import WorkCard from '@/components/common/WorkCard.vue'
import EmptyState from '@/components/ink/EmptyState.vue'
import LoadingBlock from '@/components/ink/LoadingBlock.vue'
import { useAuthStore } from '@/stores/auth'
import { useCommonStore } from '@/stores/common'
import { listEntries } from '@/api/entry'
import { listWorks } from '@/api/work'
import type { EntrySummary, UserRole, Work } from '@/types'

const router = useRouter()
const auth = useAuthStore()
const common = useCommonStore()

const loading = ref(true)
const favorites = ref<EntrySummary[]>([])
const works = ref<Work[]>([])

const roleLabels: Record<UserRole, string> = {
  student: '学生',
  teacher: '教师',
  admin: '管理员',
}

const profileStats = [
  { key: 'fav', label: '我的收藏', value: '12' },
  { key: 'work', label: '我的作品', value: '3' },
  { key: 'comment', label: '我的评论', value: '28' },
  { key: 'draft', label: '草稿箱', value: '2' },
]

const menus = [
  { icon: 'star', label: '我的收藏', desc: '收藏的文化条目与作品', to: '/entries' },
  { icon: 'edit', label: '我的投稿', desc: '投稿记录与审核进度', to: '/submit' },
  { icon: 'bell', label: '消息通知', desc: '审核结果、续写动态', soon: true },
  { icon: 'seal', label: '素材认领', desc: '认领与协作任务', to: '/claims' },
  { icon: 'doc', label: '账号设置', desc: '资料、密码与隐私', soon: true },
  { icon: 'chat', label: '帮助中心', desc: '使用指南与常见问题', soon: true },
]

const avatarText = computed(() => auth.user?.displayName?.charAt(0) ?? '拾')

onMounted(async () => {
  if (!auth.isLoggedIn) {
    loading.value = false
    return
  }
  try {
    if (!auth.user) await auth.fetchMe()
    const [entryPage, workPage] = await Promise.all([
      listEntries({ page: 1, pageSize: 3, order: 'hot' }),
      listWorks({ page: 1, pageSize: 3 }),
    ])
    favorites.value = entryPage.items
    works.value = workPage.items
  } finally {
    loading.value = false
  }
})

function onMenu(item: (typeof menus)[number]) {
  if ('soon' in item && item.soon) {
    common.showToast('该功能将在阶段 6 随个人中心完整版上线', 'info')
    return
  }
  router.push(item.to ?? '/')
}

function logout() {
  auth.logout()
  common.showToast('已退出登录', 'info')
  router.push('/')
}
</script>

<template>
  <div>
    <PageHero compact title="个人中心" subtitle="我的文化足迹 · 记录、收藏与续写" />

    <section class="container account-page">
      <EmptyState v-if="!loading && !auth.isLoggedIn" text="登录后查看你的个人中心" hint="收藏、投稿、续写与消息都在这里汇聚">
        <template #action>
          <InkButton @click="router.push({ path: '/login', query: { redirect: '/account' } })">
            <InkIcon name="users" :size="16" /> 去登录
          </InkButton>
        </template>
      </EmptyState>

      <LoadingBlock v-else-if="loading" text="正在展开个人长卷…" />

      <template v-else>
        <!-- 资料卡 -->
        <section class="card profile-card">
          <div class="profile-card__main">
            <span class="profile-card__avatar brush-title">{{ avatarText }}</span>
            <div class="profile-card__info">
              <div class="profile-card__name-row">
                <h1>{{ auth.user?.displayName ?? '拾遗用户' }}</h1>
                <span class="profile-card__role">{{ roleLabels[auth.user?.role ?? 'student'] }}</span>
              </div>
              <p class="profile-card__meta">
                <InkIcon name="school" :size="15" />
                {{ auth.user?.school ?? '齐鲁拾遗共建学校' }}
                <template v-if="auth.user?.className"> · {{ auth.user.className }}</template>
              </p>
              <p class="profile-card__meta">
                <InkIcon name="tag" :size="15" /> 账号：{{ auth.user?.username }}
              </p>
            </div>
          </div>
          <div class="profile-card__actions">
            <InkButton variant="outline" @click="common.showToast('资料编辑将在阶段 6 开放', 'info')">
              <InkIcon name="edit" :size="15" /> 编辑资料
            </InkButton>
            <InkButton variant="ghost" @click="logout">
              <InkIcon name="close" :size="15" /> 退出登录
            </InkButton>
          </div>
        </section>

        <!-- 指标 -->
        <section class="stat-row">
          <div v-for="s in profileStats" :key="s.key" class="card stat-row__item">
            <p class="brush-title">{{ s.value }}</p>
            <span>{{ s.label }}</span>
          </div>
        </section>

        <div class="account-grid">
          <div class="account-grid__main">
            <!-- 我的收藏 -->
            <section class="card panel">
              <header class="panel__head">
                <h2><InkIcon name="star" :size="18" /> 我的收藏 <em>（演示数据）</em></h2>
                <RouterLink to="/entries" class="panel__more">浏览更多 <InkIcon name="arrowRight" :size="13" /></RouterLink>
              </header>
              <EntryCard v-for="e in favorites" :key="e.id" :entry="e" variant="row" />
            </section>

            <!-- 我的作品 -->
            <section class="card panel">
              <header class="panel__head">
                <h2><InkIcon name="doc" :size="18" /> 我的作品 <em>（演示数据）</em></h2>
                <RouterLink to="/works" class="panel__more">学生成果 <InkIcon name="arrowRight" :size="13" /></RouterLink>
              </header>
              <div class="work-grid">
                <WorkCard v-for="w in works" :key="w.id" :work="w" />
              </div>
            </section>
          </div>

          <!-- 快捷入口 -->
          <aside class="card panel account-grid__side">
            <header class="panel__head">
              <h2><InkIcon name="grid" :size="18" /> 快捷入口</h2>
            </header>
            <button v-for="m in menus" :key="m.label" class="menu-item" @click="onMenu(m)">
              <span class="menu-item__icon"><InkIcon :name="m.icon" :size="19" /></span>
              <span class="menu-item__text">
                <strong>{{ m.label }}</strong>
                <em>{{ m.desc }}</em>
              </span>
              <InkIcon name="arrowRight" :size="15" class="menu-item__arrow" />
            </button>
          </aside>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.account-page {
  padding-bottom: $sp-12;
}

// 资料卡
.profile-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: $sp-5;
  padding: $sp-6;
  background:
    radial-gradient(360px 140px at 92% 0%, rgba(125, 170, 200, 0.18), transparent),
    $color-card;

  &__main {
    display: flex;
    align-items: center;
    gap: $sp-5;
  }

  &__avatar {
    width: 84px;
    height: 84px;
    border-radius: 50%;
    @include flex-center;
    font-size: $fs-3xl;
    color: #fff;
    background: linear-gradient(145deg, $color-primary-400, $color-primary-700);
    box-shadow: $shadow-sm;
  }

  &__name-row {
    display: flex;
    align-items: center;
    gap: $sp-3;
    h1 {
      font-size: $fs-2xl;
      color: $color-ink-900;
    }
  }

  &__role {
    padding: 3px 12px;
    border-radius: $radius-pill;
    font-size: $fs-xs;
    color: $color-jade-700;
    background: $color-jade-50;
  }

  &__meta {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-top: $sp-2;
    font-size: $fs-sm;
    color: $color-ink-500;
  }

  &__actions {
    display: flex;
    flex-direction: column;
    gap: $sp-3;
  }
}

// 指标
.stat-row {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: $sp-4;
  margin: $sp-5 0;

  &__item {
    padding: $sp-5;
    text-align: center;
    p {
      font-size: $fs-2xl;
      color: $color-primary-700;
    }
    span {
      font-size: $fs-sm;
      color: $color-ink-500;
    }
  }
}

// 两栏
.account-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  gap: $sp-5;
  align-items: start;

  &__main {
    display: flex;
    flex-direction: column;
    gap: $sp-5;
    min-width: 0;
  }
}

.panel {
  padding: $sp-5;

  &__head {
    @include flex-between;
    gap: $sp-3;
    margin-bottom: $sp-4;
    h2 {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: $fs-md;
      color: $color-ink-900;
      em {
        font-style: normal;
        font-size: 11px;
        font-weight: 400;
        color: $color-ink-400;
      }
    }
  }

  &__more {
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    gap: 3px;
    font-size: $fs-xs;
    color: $color-primary-600;
  }
}

.work-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: $sp-4;
}

// 菜单
.menu-item {
  display: flex;
  align-items: center;
  gap: $sp-3;
  width: 100%;
  padding: $sp-3 0;
  border-bottom: 1px dashed $color-paper-300;
  text-align: left;

  &:last-child {
    border-bottom: none;
  }

  &__icon {
    flex-shrink: 0;
    width: 40px;
    height: 40px;
    border-radius: $radius-base;
    @include flex-center;
    color: $color-primary-600;
    background: $color-primary-50;
  }

  &__text {
    flex: 1;
    strong {
      display: block;
      font-size: $fs-sm;
      color: $color-ink-800;
    }
    em {
      font-style: normal;
      font-size: 11px;
      color: $color-ink-400;
    }
  }

  &__arrow {
    color: $color-ink-400;
  }

  &:hover .menu-item__icon {
    background: $color-primary-100;
  }
}

@include respond-to(lg) {
  .profile-card {
    flex-direction: column;
    align-items: flex-start;
  }
  .profile-card__actions {
    flex-direction: row;
  }
  .account-grid {
    grid-template-columns: 1fr;
  }
  .work-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@include respond-to(md) {
  .stat-row {
    grid-template-columns: repeat(2, 1fr);
  }
  .profile-card__main {
    flex-direction: column;
    text-align: center;
  }
  .profile-card__name-row {
    justify-content: center;
  }
  .work-grid {
    grid-template-columns: 1fr;
  }
}
</style>
