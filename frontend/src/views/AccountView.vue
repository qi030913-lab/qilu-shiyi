<script setup lang="ts">
// 个人中心：收藏/投稿/作品/评论/认领六指标 + 站内通知已读闭环，全部走 /users/me/* 真实接口
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import PageHero from '@/components/ink/PageHero.vue'
import InkButton from '@/components/ink/InkButton.vue'
import InkIcon from '@/components/common/InkIcon.vue'
import EntryCard from '@/components/common/EntryCard.vue'
import WorkCard from '@/components/common/WorkCard.vue'
import EmptyState from '@/components/ink/EmptyState.vue'
import InkSkeleton from '@/components/ink/InkSkeleton.vue'
import { useAuthStore } from '@/stores/auth'
import { useCommonStore } from '@/stores/common'
import {
  getMyComments,
  getMyFavorites,
  getMyStats,
  getMySubmissions,
  getMyWorks,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/api/profile'
import { withdrawEntry } from '@/api/entry'
import type {
  EntryStatus,
  EntrySummary,
  MeStats,
  MyComment,
  NotificationItem,
  UserRole,
  Work,
} from '@/types'

const router = useRouter()
const auth = useAuthStore()
const common = useCommonStore()

const loading = ref(true)
const noteBusy = ref(false)
const stats = ref<MeStats | null>(null)
const favorites = ref<EntrySummary[]>([])
const submissions = ref<EntrySummary[]>([])
const works = ref<Work[]>([])
const comments = ref<MyComment[]>([])
const notifications = ref<NotificationItem[]>([])

const roleLabels: Record<UserRole, string> = {
  student: '学生',
  teacher: '教师',
  admin: '管理员',
}

const entryStatusMeta: Record<EntryStatus, { label: string; cls: string }> = {
  draft: { label: '草稿', cls: 'is-draft' },
  pending: { label: '待审核', cls: 'is-pending' },
  featured: { label: '精选发布', cls: 'is-featured' },
  published: { label: '已发布', cls: 'is-published' },
  rejected: { label: '已驳回', cls: 'is-rejected' },
}

const commentStatusMeta: Record<string, { label: string; cls: string }> = {
  pending: { label: '待审核', cls: 'is-pending' },
  visible: { label: '已通过', cls: 'is-published' },
  hidden: { label: '已隐藏', cls: 'is-rejected' },
}

const notificationMeta: Record<string, { label: string; icon: string }> = {
  review: { label: '审核', icon: 'seal' },
  claim: { label: '认领', icon: 'users' },
  comment: { label: '评论', icon: 'chat' },
  system: { label: '系统', icon: 'bell' },
}

interface StatCard {
  key: string
  label: string
  value: number
  target?: string
  to?: string
  highlight?: boolean
}

interface MenuItem {
  icon: string
  label: string
  desc: string
  target?: string
  to?: string
  soon?: boolean
  badge?: number
}

const statCards = computed<StatCard[]>(() => [
  { key: 'favorites', label: '我的收藏', value: stats.value?.favorites ?? 0, target: 'panel-favorites' },
  { key: 'submissions', label: '我的投稿', value: stats.value?.submissions ?? 0, target: 'panel-submissions' },
  { key: 'works', label: '我的作品', value: stats.value?.works ?? 0, target: 'panel-works' },
  { key: 'comments', label: '我的评论', value: stats.value?.comments ?? 0, target: 'panel-comments' },
  { key: 'claims', label: '素材认领', value: stats.value?.claims ?? 0, to: '/claims' },
  {
    key: 'unread',
    label: '未读消息',
    value: stats.value?.unreadNotifications ?? 0,
    target: 'panel-notifications',
    highlight: true,
  },
])

const menus = computed<MenuItem[]>(() => [
  { icon: 'star', label: '我的收藏', desc: '收藏的文化条目与作品', target: 'panel-favorites' },
  { icon: 'edit', label: '我的投稿', desc: '投稿记录与审核进度', target: 'panel-submissions' },
  {
    icon: 'bell',
    label: '消息通知',
    desc: '审核结果、续写动态',
    target: 'panel-notifications',
    badge: stats.value?.unreadNotifications ?? 0,
  },
  { icon: 'seal', label: '素材认领', desc: '认领与协作任务', to: '/claims' },
  { icon: 'doc', label: '账号设置', desc: '资料、密码与隐私', soon: true },
  { icon: 'chat', label: '帮助中心', desc: '使用指南与常见问题', soon: true },
])

const avatarText = computed(() => auth.user?.displayName?.charAt(0) ?? '拾')

onMounted(async () => {
  if (!auth.isLoggedIn) {
    loading.value = false
    return
  }
  try {
    if (!auth.user) await auth.fetchMe()
    const [favPage, subPage, workPage, commentList, statsRes, notePage] = await Promise.all([
      getMyFavorites({ page: 1, pageSize: 4 }),
      getMySubmissions({ page: 1, pageSize: 5 }),
      getMyWorks({ page: 1, pageSize: 3 }),
      getMyComments(),
      getMyStats(),
      listNotifications({ page: 1, pageSize: 8 }),
    ])
    favorites.value = favPage.items
    submissions.value = subPage.items
    works.value = workPage.items
    comments.value = commentList
    stats.value = statsRes
    notifications.value = notePage.items
  } finally {
    loading.value = false
  }
})

function isVisibleEntry(status: EntryStatus): boolean {
  return status === 'published' || status === 'featured'
}

async function onWithdraw(id: number) {
  try {
    await withdrawEntry(id)
    common.showToast('已撤回，条目转为草稿，可继续编辑后重投', 'success')
    const [subPage, statsRes] = await Promise.all([
      getMySubmissions({ page: 1, pageSize: 5 }),
      getMyStats(),
    ])
    submissions.value = subPage.items
    stats.value = statsRes
  } catch {
    // 拦截器已提示
  }
}

function formatDateTime(iso: string): string {
  if (!iso) return ''
  return `${iso.slice(0, 10)} ${iso.slice(11, 16)}`
}

function scrollToPanel(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function onMenu(item: MenuItem) {
  if (item.soon) {
    common.showToast('该功能将在后续版本开放', 'info')
    return
  }
  if (item.to) {
    router.push(item.to)
    return
  }
  if (item.target) scrollToPanel(item.target)
}

function onStatCard(card: StatCard) {
  if (card.to) router.push(card.to)
  else if (card.target) scrollToPanel(card.target)
}

async function openNotification(note: NotificationItem) {
  if (!note.isRead) {
    try {
      const updated = await markNotificationRead(note.id)
      note.isRead = updated.isRead
      if (stats.value) {
        stats.value.unreadNotifications = Math.max(0, stats.value.unreadNotifications - 1)
      }
    } catch {
      return // 统一错误拦截器已提示
    }
  }
  if (note.link) router.push(note.link)
}

async function readAll() {
  if (noteBusy.value || !stats.value?.unreadNotifications) return
  noteBusy.value = true
  try {
    const { updated } = await markAllNotificationsRead()
    notifications.value.forEach((n) => {
      n.isRead = true
    })
    if (stats.value) {
      stats.value.unreadNotifications = Math.max(0, stats.value.unreadNotifications - updated)
    }
    common.showToast(updated ? `已将 ${updated} 条通知标记为已读` : '暂无未读通知', 'success')
  } finally {
    noteBusy.value = false
  }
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

      <!-- 整页骨架：资料卡 / 六指标 / 消息与投稿面板，与真实版式同构 -->
      <div v-else-if="loading" class="account-skel" aria-hidden="true">
        <div class="card profile-card account-skel__profile">
          <div class="profile-card__main">
            <InkSkeleton width="84px" height="84px" radius="50%" />
            <span class="account-skel__lines">
              <InkSkeleton height="28px" width="240px" />
              <InkSkeleton height="21px" width="300px" />
              <InkSkeleton height="21px" width="220px" />
            </span>
          </div>
          <span class="account-skel__actions">
            <InkSkeleton width="96px" height="38px" radius="8px" />
            <InkSkeleton width="96px" height="38px" radius="8px" />
          </span>
        </div>
        <div class="stat-row">
          <div v-for="i in 6" :key="`acc-stat-skel-${i}`" class="card stat-row__item stat-row__item--skeleton">
            <InkSkeleton height="32px" width="42%" />
            <InkSkeleton height="19px" width="62%" />
          </div>
        </div>
        <div class="account-grid">
          <div class="account-grid__main">
            <section v-for="i in 2" :key="`acc-panel-skel-${i}`" class="card panel">
              <header class="account-skel__head">
                <InkSkeleton width="28px" height="28px" radius="50%" />
                <InkSkeleton height="24px" width="120px" />
              </header>
              <div v-for="j in 4" :key="`acc-row-skel-${j}`" class="account-skel__note">
                <InkSkeleton width="38px" height="38px" radius="10px" />
                <span class="account-skel__lines account-skel__lines--note">
                  <InkSkeleton height="19px" :width="j % 2 ? '62%' : '48%'" />
                  <InkSkeleton height="17px" width="86%" />
                </span>
              </div>
            </section>
          </div>
          <aside class="card panel account-grid__side">
            <header class="account-skel__head">
              <InkSkeleton width="28px" height="28px" radius="50%" />
              <InkSkeleton height="24px" width="96px" />
            </header>
            <InkSkeleton v-for="j in 3" :key="`acc-side-skel-${j}`" height="120px" radius="8px" class="account-skel__side-block" />
          </aside>
        </div>
      </div>

      <template v-else>
        <!-- 资料卡 -->
        <section class="card profile-card ink-fade-in">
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
            <InkButton variant="outline" @click="common.showToast('资料编辑将在后续版本开放', 'info')">
              <InkIcon name="edit" :size="15" /> 编辑资料
            </InkButton>
            <InkButton variant="ghost" @click="logout">
              <InkIcon name="close" :size="15" /> 退出登录
            </InkButton>
          </div>
        </section>

        <!-- 六指标（真实计数，点击直达对应面板） -->
        <section class="stat-row">
          <button
            v-for="s in statCards"
            :key="s.key"
            class="card stat-row__item"
            :class="{ 'stat-row__item--hot': s.highlight && s.value > 0 }"
            @click="onStatCard(s)"
          >
            <p class="brush-title">{{ s.value }}</p>
            <span>{{ s.label }}</span>
          </button>
        </section>

        <div class="account-grid">
          <div class="account-grid__main">
            <!-- 消息通知 -->
            <section id="panel-notifications" class="card panel">
              <header class="panel__head">
                <h2>
                  <InkIcon name="bell" :size="18" /> 消息通知
                  <span v-if="stats?.unreadNotifications" class="unread-badge">{{ stats.unreadNotifications }}</span>
                </h2>
                <button class="panel__action" :disabled="noteBusy || !stats?.unreadNotifications" @click="readAll">
                  全部已读
                </button>
              </header>
              <EmptyState v-if="!notifications.length" text="还没有通知" hint="审核结果与协作动态会在这里提醒你" />
              <ul v-else class="note-list">
                <li v-for="n in notifications" :key="n.id">
                  <button class="note-item" :class="{ 'is-unread': !n.isRead }" @click="openNotification(n)">
                    <span class="note-item__icon">
                      <InkIcon :name="notificationMeta[n.category]?.icon ?? 'bell'" :size="18" />
                    </span>
                    <span class="note-item__body">
                      <span class="note-item__head">
                        <strong>{{ n.title }}</strong>
                        <span class="note-item__tag">{{ notificationMeta[n.category]?.label ?? '通知' }}</span>
                        <time>{{ formatDateTime(n.createdAt) }}</time>
                      </span>
                      <span v-if="n.content" class="note-item__content">{{ n.content }}</span>
                    </span>
                    <span v-if="!n.isRead" class="note-item__dot" aria-label="未读" />
                  </button>
                </li>
              </ul>
            </section>

            <!-- 我的投稿（含待审/驳回状态） -->
            <section id="panel-submissions" class="card panel">
              <header class="panel__head">
                <h2><InkIcon name="edit" :size="18" /> 我的投稿</h2>
                <RouterLink to="/submit" class="panel__more">去投稿 <InkIcon name="arrowRight" :size="13" /></RouterLink>
              </header>
              <EmptyState v-if="!submissions.length" text="还没有投稿记录" hint="把家乡的故事讲给更多人听" />
              <ul v-else class="submission-list">
                <li v-for="s in submissions" :key="s.id">
                  <RouterLink v-if="isVisibleEntry(s.status)" :to="`/entries/${s.id}`" class="submission-row is-link">
                    <span class="submission-row__main">
                      <span class="submission-row__title-row">
                        <h3>{{ s.title }}</h3>
                        <span class="status-badge" :class="entryStatusMeta[s.status].cls">
                          {{ entryStatusMeta[s.status].label }}
                        </span>
                      </span>
                      <p>{{ s.summary }}</p>
                      <span class="submission-row__meta">
                        {{ s.categoryLabel }} · {{ s.regionName }} · {{ s.updatedAt.slice(0, 10) }}
                      </span>
                    </span>
                    <InkIcon name="arrowRight" :size="15" class="submission-row__arrow" />
                  </RouterLink>
                  <div v-else class="submission-row">
                    <span class="submission-row__main">
                      <span class="submission-row__title-row">
                        <h3>{{ s.title }}</h3>
                        <span class="status-badge" :class="entryStatusMeta[s.status].cls">
                          {{ entryStatusMeta[s.status].label }}
                        </span>
                      </span>
                      <p>{{ s.summary }}</p>
                      <span class="submission-row__meta">
                        {{ s.categoryLabel }} · {{ s.regionName }} · {{ s.updatedAt.slice(0, 10) }}
                      </span>
                      <span class="submission-row__actions">
                        <RouterLink
                          v-if="s.status === 'rejected' || s.status === 'draft'"
                          :to="`/submit?edit=${s.id}`"
                          class="submission-row__act"
                        >
                          <InkIcon name="edit" :size="13" /> {{ s.status === 'rejected' ? '修改重投' : '继续编辑' }}
                        </RouterLink>
                        <button
                          v-if="s.status === 'pending'"
                          type="button"
                          class="submission-row__act is-danger"
                          @click="onWithdraw(s.id)"
                        >
                          <InkIcon name="close" :size="13" /> 撤回
                        </button>
                      </span>
                    </span>
                  </div>
                </li>
              </ul>
            </section>

            <!-- 我的收藏 -->
            <section id="panel-favorites" class="card panel">
              <header class="panel__head">
                <h2><InkIcon name="star" :size="18" /> 我的收藏</h2>
                <RouterLink to="/entries" class="panel__more">浏览更多 <InkIcon name="arrowRight" :size="13" /></RouterLink>
              </header>
              <EmptyState v-if="!favorites.length" text="还没有收藏条目" hint="在条目详情页点星标，随时回来重读" />
              <EntryCard v-for="e in favorites" :key="e.id" :entry="e" variant="row" />
            </section>

            <!-- 我的作品 -->
            <section id="panel-works" class="card panel">
              <header class="panel__head">
                <h2><InkIcon name="doc" :size="18" /> 我的作品</h2>
                <RouterLink to="/works" class="panel__more">学生成果 <InkIcon name="arrowRight" :size="13" /></RouterLink>
              </header>
              <EmptyState v-if="!works.length" text="还没有提交作品" hint="实践周的图文、视频与 AI 创作都可以投稿" />
              <div v-else class="work-grid">
                <div v-for="w in works" :key="w.id" class="work-grid__item">
                  <span class="status-badge work-grid__status" :class="entryStatusMeta[w.status].cls">
                    {{ entryStatusMeta[w.status].label }}
                  </span>
                  <WorkCard :work="w" />
                </div>
              </div>
            </section>

            <!-- 我的评论与续写 -->
            <section id="panel-comments" class="card panel">
              <header class="panel__head">
                <h2><InkIcon name="chat" :size="18" /> 我的评论与续写</h2>
              </header>
              <EmptyState v-if="!comments.length" text="还没有评论记录" hint="在条目详情页参与讨论与开放续写" />
              <ul v-else class="comment-list">
                <li v-for="c in comments" :key="c.id" class="comment-row">
                  <span class="comment-row__head">
                    <RouterLink :to="`/entries/${c.entryId}`" class="comment-row__entry">
                      《{{ c.entryTitle }}》
                    </RouterLink>
                    <span class="status-badge" :class="commentStatusMeta[c.status]?.cls ?? 'is-draft'">
                      {{ commentStatusMeta[c.status]?.label ?? c.status }}
                    </span>
                    <time>{{ c.createdAt.slice(0, 10) }}</time>
                  </span>
                  <p>{{ c.content }}</p>
                </li>
              </ul>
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
              <span v-if="m.badge" class="menu-item__badge">{{ m.badge }}</span>
              <InkIcon v-else name="arrowRight" :size="15" class="menu-item__arrow" />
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
// ---------- 首载整页骨架 ----------
.account-skel {
  &__profile {
    cursor: default;
  }
  &__lines {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
  }
  &__lines--note {
    gap: 5px;
    flex: 1;
  }
  &__actions {
    display: flex;
    gap: 10px;
  }
  &__head {
    display: flex;
    align-items: center;
    gap: 8px;
    padding-bottom: 12px;
    margin-bottom: 14px;
    border-bottom: $border-light;
  }
  &__note {
    display: flex;
    align-items: flex-start;
    gap: 10px;

    + .account-skel__note { margin-top: 12px; }
  }
  &__side-block {
    display: block;

    + .account-skel__side-block { margin-top: 14px; }
  }
}

// ---------- 资料卡 ----------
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
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: $sp-4;
  margin: $sp-5 0;

  // 六指标骨架：数值/标签两行骨架条，行高对齐真实毛笔数值与标签
  &__item--skeleton {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    cursor: default;
  }

  &__item {
    padding: $sp-5 $sp-3;
    text-align: center;
    cursor: pointer;
    transition: transform $transition-base, box-shadow $transition-base;

    &:hover {
      transform: translateY(-2px);
    }

    p {
      font-size: $fs-2xl;
      color: $color-primary-700;
    }
    span {
      font-size: $fs-sm;
      color: $color-ink-500;
    }

    &--hot p {
      color: $color-cinnabar-600;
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
  scroll-margin-top: calc(#{$header-height} + #{$sp-4});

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

  &__action {
    flex-shrink: 0;
    padding: 4px 14px;
    border-radius: $radius-pill;
    border: 1px solid $color-primary-300;
    font-size: $fs-xs;
    color: $color-primary-700;
    background: $color-card;
    transition: all $transition-base;

    &:hover:not(:disabled) {
      background: $color-primary-50;
    }
    &:disabled {
      color: $color-ink-400;
      border-color: $color-paper-300;
      cursor: not-allowed;
    }
  }
}

.unread-badge {
  min-width: 20px;
  padding: 1px 7px;
  border-radius: $radius-pill;
  font-size: $fs-xs;
  color: #fff;
  background: $color-cinnabar-500;
}

// 状态徽章
.status-badge {
  flex-shrink: 0;
  padding: 2px 10px;
  border-radius: $radius-pill;
  font-size: $fs-xs;
  white-space: nowrap;

  &.is-draft {
    color: $color-ink-600;
    background: rgba(28, 43, 51, 0.06);
  }
  &.is-pending {
    color: $color-ochre-700;
    background: $color-ochre-50;
  }
  &.is-published {
    color: $color-jade-700;
    background: $color-jade-50;
  }
  &.is-featured {
    color: #fff;
    background: linear-gradient(135deg, $color-primary-500, $color-primary-700);
  }
  &.is-rejected {
    color: $color-cinnabar-700;
    background: $color-cinnabar-50;
  }
}

// 通知
.note-list {
  display: flex;
  flex-direction: column;
}

.note-item {
  display: flex;
  align-items: flex-start;
  gap: $sp-3;
  width: 100%;
  padding: $sp-3;
  border-radius: $radius-base;
  text-align: left;
  transition: background $transition-base;

  &:hover {
    background: $color-primary-50;
  }

  &__icon {
    flex-shrink: 0;
    width: 38px;
    height: 38px;
    border-radius: 50%;
    @include flex-center;
    color: $color-primary-600;
    background: $color-primary-50;
  }

  &__body {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  &__head {
    display: flex;
    align-items: center;
    gap: $sp-2;
    strong {
      font-size: $fs-sm;
      color: $color-ink-800;
    }
    time {
      margin-left: auto;
      flex-shrink: 0;
      font-size: $fs-xs;
      color: $color-ink-400;
    }
  }

  &__tag {
    flex-shrink: 0;
    padding: 1px 8px;
    border-radius: $radius-pill;
    font-size: 11px;
    color: $color-primary-700;
    background: $color-primary-50;
  }

  &__content {
    font-size: $fs-sm;
    color: $color-ink-500;
    line-height: 1.6;
    @include ellipsis-multi(2);
  }

  &__dot {
    flex-shrink: 0;
    width: 8px;
    height: 8px;
    margin-top: 14px;
    border-radius: 50%;
    background: $color-cinnabar-500;
  }

  &.is-unread strong {
    color: $color-ink-900;
  }
}

// 投稿
.submission-list {
  display: flex;
  flex-direction: column;
  gap: $sp-3;
}

.submission-row {
  display: flex;
  align-items: center;
  gap: $sp-3;
  padding: $sp-4;
  border: 1px solid $color-paper-200;
  border-radius: $radius-base;
  transition: all $transition-base;

  &.is-link {
    width: 100%;
    text-align: left;
    &:hover {
      border-color: $color-primary-300;
      background: $color-primary-50;
    }
  }

  &__main {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  &__title-row {
    display: flex;
    align-items: center;
    gap: $sp-3;
    h3 {
      font-size: $fs-md;
      color: $color-ink-900;
      @include ellipsis;
    }
  }

  p {
    font-size: $fs-sm;
    color: $color-ink-500;
    line-height: 1.6;
    @include ellipsis-multi(2);
  }

  &__meta {
    font-size: $fs-xs;
    color: $color-ink-400;
  }

  &__arrow {
    flex-shrink: 0;
    color: $color-ink-400;
  }

  &__actions {
    display: flex;
    gap: $sp-3;
    margin-top: 2px;
  }
  &__act {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: $fs-xs;
    color: $color-primary-600;
    transition: color $transition-base;
    &:hover {
      color: $color-primary-700;
    }
    &.is-danger {
      color: $color-danger;
    }
  }
}

.work-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: $sp-4;

  &__item {
    position: relative;
  }
  &__status {
    position: absolute;
    top: $sp-2;
    right: $sp-2;
    z-index: 1;
  }
}

// 评论
.comment-list {
  display: flex;
  flex-direction: column;
}

.comment-row {
  padding: $sp-3 0;
  border-bottom: 1px dashed $color-paper-300;

  &:last-child {
    border-bottom: none;
  }

  &__head {
    display: flex;
    align-items: center;
    gap: $sp-3;
    margin-bottom: 6px;
    time {
      margin-left: auto;
      font-size: $fs-xs;
      color: $color-ink-400;
    }
  }

  &__entry {
    font-size: $fs-sm;
    font-weight: 600;
    color: $color-primary-700;
    @include ellipsis;
  }

  p {
    font-size: $fs-sm;
    color: $color-ink-600;
    line-height: 1.7;
  }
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

  &__badge {
    min-width: 20px;
    padding: 1px 7px;
    border-radius: $radius-pill;
    font-size: $fs-xs;
    color: #fff;
    background: $color-cinnabar-500;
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
  .stat-row {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .account-grid {
    grid-template-columns: 1fr;
  }
  .work-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@include respond-to(md) {
  .stat-row {
    grid-template-columns: repeat(2, minmax(0, 1fr));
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
  .note-item__head time {
    display: none;
  }
}
</style>
