<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import InkTabs, { type TabItem } from '@/components/ink/InkTabs.vue'
import InkButton from '@/components/ink/InkButton.vue'
import InkInput from '@/components/ink/InkInput.vue'
import InkTag from '@/components/ink/InkTag.vue'
import InkIcon from '@/components/common/InkIcon.vue'
import InkSkeleton from '@/components/ink/InkSkeleton.vue'
import EmptyState from '@/components/ink/EmptyState.vue'
import CategoryCover from '@/components/common/CategoryCover.vue'
import EntryCard from '@/components/common/EntryCard.vue'
import EntryMiniMap from '@/components/maps/EntryMiniMap.vue'
import KnowledgeGraph, { type GraphNode } from '@/components/common/KnowledgeGraph.vue'
import {
  createClaim,
  deleteEntryComment,
  getEntry,
  getEntryComments,
  getEntryReview,
  getRelatedEntries,
  listEntries,
  postEntryComment,
  toggleEntryFavorite,
  type CurationReview,
} from '@/api/entry'
import { apaCitation, gbCitation } from '@/utils/citation'
import { visualOf } from '@/utils/categoryVisual'
import { useCommonStore } from '@/stores/common'
import { useAuthStore } from '@/stores/auth'
import type { CommentItem, EntryDetail, EntrySummary } from '@/types'
import quoteImg from '@/assets/images/entry/ink-pavilion-quote.jpeg'
import robotImg from '@/assets/images/entry/robot-mascot.jpeg'

const route = useRoute()
const router = useRouter()
const common = useCommonStore()
const auth = useAuthStore()

const loading = ref(true)
const entry = ref<EntryDetail | null>(null)
// 毛笔字体缺 U+00B7（如《诗经·大东》），拆分标题让间隔号单独走 sans，避免满 em 黑盒
const titleParts = computed(() => (entry.value?.title ?? '').split(/(·)/))
const related = ref<EntrySummary[]>([])
const comments = ref<CommentItem[]>([])
const review = ref<CurationReview | null>(null)
const nearby = ref<EntrySummary[]>([])
const pool = ref<EntrySummary[]>([])
const poolOffset = ref(0)

const tab = ref('detail')
const tabItems: TabItem[] = [
  { key: 'detail', label: '条目详情' },
  { key: 'map', label: '相关地图' },
  { key: 'discuss', label: '讨论与续写' },
]

const favored = ref(false)
const commentText = ref('')
const submitting = ref(false)

const mediaPlaceholders = [
  { caption: '现场活动影像', author: '研学小组', date: '2026', vintage: false },
  { caption: '传统手艺特写', author: '研学小组', date: '2026', vintage: false },
  { caption: '传承人口述访谈', author: '研学小组', date: '2026', vintage: false },
  { caption: '历史资料扫描', author: '济南市档案馆', date: '1986', vintage: true },
]

const paragraphs = computed(() => (entry.value?.content ?? '').split('\n').filter(Boolean))
const gb = computed(() => (entry.value ? gbCitation(entry.value) : ''))
const apa = computed(() => (entry.value ? apaCitation(entry.value) : ''))

const graphNodes = computed<GraphNode[]>(() => {
  if (!entry.value) return []
  const e = entry.value
  const nodes: GraphNode[] = [
    { name: e.regionName, kind: '地理景观', to: `/entries?adcode=${e.adcode}` },
    ...e.tags.slice(0, 2).map((t) => ({ name: t, kind: '文化主题' })),
    ...related.value.slice(0, 2).map((r) => ({ name: r.title, kind: '相关条目', to: `/entries/${r.id}` })),
  ]
  return nodes.slice(0, 5)
})

const railRecommend = computed(() => {
  if (!pool.value.length) return related.value.slice(0, 4)
  const rotated = [...pool.value.slice(poolOffset.value), ...pool.value.slice(0, poolOffset.value)]
  return rotated.filter((e) => e.id !== Number(route.params.id)).slice(0, 4)
})

const aiSummary = computed(() => {
  const e = entry.value
  if (!e) return ''
  return `《${e.title}》是以${e.regionName}为核心的${e.categoryLabel}类文化条目，形成于${e.tags.join('、')}等多元文化内容中，融合了祭祀祈福、民间艺术、商贸集市与地方饮食等山东地区民俗、商业文化与信仰习俗的重要窗口，是研究齐鲁乡土文化的活态样本。`
})

const folkQuote = computed(() => {
  const e = entry.value
  if (!e) return ''
  return `“${e.tags[0] ?? '乡韵'}传千年，${e.regionName}里见人间。”`
})

// ---- 纯展示派生（对齐静态参考 entry.css / entry.js 的视觉口径，不改动业务数据）----
// 印章取分类名前二字（参考版 E.seal「民俗」的竖排朱砂印）
const sealText = computed(() => (entry.value?.categoryLabel ?? '民俗').slice(0, 2))
const mediaImages = computed(() => (entry.value?.mediaList ?? []).filter((m) => m.type === 'image' && m.url))
// 封面优先 API cover，其次首张真实媒体图；无图时模板回落 CategoryCover 渐变纹理
const heroCover = computed(() => entry.value?.cover || mediaImages.value[0]?.url || '')
const fieldNoteImg = computed(() => mediaImages.value[1]?.url ?? mediaImages.value[0]?.url ?? '')
const locCover = computed(() => heroCover.value)
// 地图浮卡（loc-card）：仅当鼠标悬停在地图高亮市上时显示
const locCardVisible = ref(false)
const introText = computed(() => paragraphs.value[0] || entry.value?.summary || '')
const mediaCount = computed(() => entry.value?.mediaList.length || mediaPlaceholders.length)

// 姓氏字牌底色：与静态高保真版 avatarTone 同哈希同色板
const AVATAR_TONES = ['#2f6d96', '#358a7a', '#b98a48', '#c8402f', '#7a5ca8', '#4d88ae', '#a93226', '#2a6f62']
function avatarTone(name: string): string {
  let h = 0
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0
  return AVATAR_TONES[h % AVATAR_TONES.length]
}

async function load(id: number) {
  loading.value = true
  try {
    // 无策展评语的条目不请求 /review（后端 hasReview 标记），避免必然 404 的控制台噪音
    const [detail, relatedResp, commentResp, allPage] = await Promise.all([
      getEntry(id),
      getRelatedEntries(id),
      getEntryComments(id),
      listEntries({ page: 1, pageSize: 200 }),
    ])
    entry.value = detail
    related.value = relatedResp
    comments.value = commentResp
    review.value = detail.hasReview ? await getEntryReview(id).catch(() => null) : null
    pool.value = allPage.items.filter((e) => e.id !== id)
    const near = await listEntries({ adcode: detail.adcode, page: 1, pageSize: 6 })
    nearby.value = near.items.filter((e) => e.id !== id).slice(0, 5)
    favored.value = false
    tab.value = 'detail'
    poolOffset.value = 0
  } finally {
    loading.value = false
  }
}

function shuffleRecommend() {
  poolOffset.value = (poolOffset.value + 4) % Math.max(pool.value.length, 1)
}

async function copyText(text: string, label: string) {
  try {
    await navigator.clipboard.writeText(text)
    common.showToast(`${label}已复制到剪贴板`, 'success')
  } catch {
    common.showToast('复制失败，请手动选择文本复制', 'error')
  }
}

async function share() {
  await copyText(window.location.href, '条目链接')
}

function requireLogin(action?: string) {
  if (!auth.isLoggedIn) {
    common.showToast('请先登录后再操作', 'info')
    router.push({ path: '/login', query: { redirect: route.fullPath } })
    return false
  }
  if (action) common.showToast(action, 'success')
  return true
}

async function favorite() {
  if (!requireLogin('')) return
  if (!entry.value) return
  const previous = favored.value
  try {
    const result = await toggleEntryFavorite(entry.value.id)
    favored.value = result.active
    entry.value.favoriteCount = result.count
    common.showToast(result.active ? '已加入收藏' : '已取消收藏', result.active ? 'success' : 'info')
  } catch {
    favored.value = previous // 失败回滚，避免按钮态与服务端不一致
    common.showToast('操作失败，请稍后重试', 'error')
  }
}

async function claim() {
  if (!requireLogin('')) return
  if (!entry.value) return
  if (auth.role !== 'student') {
    common.showToast('续写认领仅对学生账号开放', 'info')
    return
  }
  try {
    await createClaim(entry.value.id, '希望参与该条目的田野续写与资料补充')
    common.showToast('续写认领已提交，等待教师审核', 'success')
  } catch (err) {
    common.showToast((err as { message?: string }).message ?? '认领提交失败', 'error')
  }
}

async function submitComment() {
  if (!commentText.value.trim()) {
    common.showToast('请先输入续写内容', 'info')
    return
  }
  if (!auth.isLoggedIn) {
    common.showToast('请先登录后再发表', 'info')
    router.push({ path: '/login', query: { redirect: route.fullPath } })
    return
  }
  submitting.value = true
  try {
    const created = await postEntryComment(Number(route.params.id), commentText.value.trim())
    comments.value.unshift(created)
    commentText.value = ''
    common.showToast('续写已发布', 'success')
  } catch (err) {
    common.showToast((err as { message?: string }).message ?? '发布失败，请稍后重试', 'error')
  } finally {
    submitting.value = false
  }
}

function canDeleteComment(c: CommentItem) {
  if (!auth.isLoggedIn) return false
  return c.userId === auth.user?.id || auth.role === 'teacher' || auth.role === 'admin'
}

async function onDeleteComment(commentId: number) {
  try {
    await deleteEntryComment(Number(route.params.id), commentId)
    comments.value = comments.value.filter((c) => c.id !== commentId)
    common.showToast('评论已删除', 'success')
  } catch {
    // 拦截器已提示
  }
}

onMounted(() => load(Number(route.params.id)))

// 同路由组件复用（相关条目/附近推荐互跳）时 params 变化但不会重新挂载，需主动重载
watch(
  () => route.params.id,
  (id) => {
    if (id) load(Number(id))
  },
)
</script>

<template>
  <!-- 稳定单根：路由级 <Transition> 挂在组件根节点上，若根节点随异步数据
       在骨架 / 正文 / 空态之间替换，enter 的 transitionend 监听会随旧节点销毁，
       新节点永久停在 fade-enter-from(opacity:0)，表现为整页空白 -->
  <div class="detail-page">
    <!-- 整页结构化骨架：面包屑 / Hero(440px) / 操作条 / Tabs / 两栏面板，与真实版式同构压低 CLS -->
    <div v-if="loading" class="container entry-wrap detail-skel" aria-hidden="true">
      <InkSkeleton class="detail-skel__crumb" height="18px" width="38%" />
      <div class="detail-skel__hero">
        <span class="detail-skel__hero-text">
          <InkSkeleton height="40px" width="56%" />
          <InkSkeleton height="20px" width="38%" />
          <InkSkeleton height="22px" width="72%" />
          <span class="detail-skel__tags">
            <InkSkeleton v-for="i in 4" :key="`dtag-${i}`" width="64px" height="28px" radius="999px" />
          </span>
        </span>
      </div>
      <div class="detail-skel__bar">
        <InkSkeleton v-for="i in 3" :key="`dbtn-${i}`" width="112px" height="42px" radius="10px" />
        <span class="detail-skel__bar-meta">
          <InkSkeleton width="26px" height="26px" radius="50%" />
          <InkSkeleton height="18px" width="180px" />
          <InkSkeleton height="18px" width="150px" />
        </span>
      </div>
      <div class="detail-skel__tabs">
        <InkSkeleton v-for="i in 4" :key="`dtab-${i}`" width="96px" height="24px" />
      </div>
      <div class="detail-skel__grid">
        <div class="detail-skel__main">
          <section class="panel detail-skel__panel">
            <div class="detail-skel__head">
              <InkSkeleton width="32px" height="32px" radius="50%" />
              <InkSkeleton height="26px" width="30%" />
            </div>
            <InkSkeleton v-for="(w, i) in ['96%', '88%', '92%', '64%']" :key="`dp-${i}`" class="detail-skel__line" height="26px" :width="w" />
          </section>
          <section class="panel detail-skel__panel">
            <div class="detail-skel__head">
              <InkSkeleton width="32px" height="32px" radius="50%" />
              <InkSkeleton height="26px" width="24%" />
            </div>
            <InkSkeleton v-for="(w, i) in ['92%', '96%', '78%']" :key="`dn-${i}`" class="detail-skel__line" height="26px" :width="w" />
          </section>
        </div>
        <div class="detail-skel__side">
          <section class="panel detail-skel__panel">
            <InkSkeleton height="200px" radius="8px" />
            <InkSkeleton class="detail-skel__line" height="20px" width="72%" />
          </section>
          <section class="panel detail-skel__panel">
            <InkSkeleton height="160px" radius="8px" />
          </section>
        </div>
      </div>
    </div>
    <div v-else-if="entry" class="container entry-wrap ink-fade-in">
      <!-- 面包屑（components.css breadcrumb；移动端让位给 Hero 顶部返回钮） -->
      <nav class="breadcrumb entry-breadcrumb" aria-label="面包屑">
        <RouterLink to="/" aria-label="首页"><InkIcon name="home" :size="15" /></RouterLink>
        <span class="sep">›</span><RouterLink to="/entries">文化条目</RouterLink>
        <span class="sep">›</span><RouterLink :to="`/entries?categoryKey=${entry.categoryKey}`">{{ entry.categoryLabel }}</RouterLink>
        <span class="sep">›</span><span aria-current="page">{{ entry.title }}</span>
      </nav>

      <!-- ============ 详情 Hero：全幅照片 + 白色操作条（entry.css entry-hero） ============ -->
      <section class="entry-hero">
        <div class="entry-hero__stage">
          <div class="entry-hero__bg">
            <img v-if="heroCover" :src="heroCover" :alt="entry.title" />
            <CategoryCover v-else :category-key="entry.categoryKey" :seed="entry.id" height="100%" :show-glyph="false" />
          </div>
          <div class="entry-hero__veil" />
          <!-- 移动端顶部返回 / 搜索 / 分享（仅 ≤860 显示） -->
          <div class="entry-hero__topicons">
            <RouterLink to="/entries" class="entry-topbtn entry-topbtn--back" aria-label="返回">
              <InkIcon name="arrowRight" :size="20" />
            </RouterLink>
            <span class="entry-topicons__right">
              <RouterLink to="/search" class="entry-topbtn" aria-label="搜索"><InkIcon name="search" :size="20" /></RouterLink>
              <button class="entry-topbtn" type="button" aria-label="分享" @click="share"><InkIcon name="share" :size="20" /></button>
            </span>
          </div>
          <div class="entry-hero__body">
            <div class="entry-hero__title-row">
              <h1 class="entry-hero__title">
                <template v-for="(part, i) in titleParts" :key="i">
                  <span v-if="part === '·'" class="entry-hero__dot" aria-hidden="true">·</span>
                  <template v-else>{{ part }}</template>
                </template>
              </h1>
              <span class="seal entry-hero__seal">{{ sealText }}</span>
            </div>
            <p class="entry-hero__subtitle">{{ entry.tags.join(' · ') }}</p>
            <p class="entry-hero__intro">{{ entry.summary }}</p>
            <div class="entry-hero__tags">
              <InkTag v-for="t in entry.tags" :key="t" round :type="visualOf(entry.categoryKey).tagType">{{ t }}</InkTag>
              <InkTag round type="jade">{{ entry.regionName }}</InkTag>
            </div>
          </div>
        </div>
        <div class="entry-hero__bar">
          <div class="entry-hero__actions">
            <button class="btn btn--fav" :class="{ 'is-active': favored }" type="button" @click="favorite">
              <InkIcon name="heart" :size="17" /> 收藏 <b>{{ entry.favoriteCount }}</b>
            </button>
            <button class="btn btn--share" type="button" @click="share"><InkIcon name="share" :size="17" /> 分享</button>
            <InkButton @click="claim"><InkIcon name="edit" :size="16" /> 续写认领</InkButton>
          </div>
          <div class="entry-hero__meta">
            <span class="meta-group">
              <span class="avatar" :style="{ background: avatarTone(entry.authorName ?? '拾遗') }">{{ (entry.authorName ?? '拾').charAt(0) }}</span>
              <span><b>贡献者</b> {{ entry.authorName ?? '齐鲁拾遗研学社' }}<template v-if="entry.school"> · {{ entry.school }}</template></span>
            </span>
            <span class="meta-group">
              <span class="meta-ico"><InkIcon name="book" :size="16" /></span>
              <span><b>来源课程</b> {{ entry.className ?? entry.sourceDoc ?? '田野调查记录' }}</span>
            </span>
            <span class="meta-group">
              <span class="meta-ico"><InkIcon name="check" :size="16" /></span>
              <span><b>发布状态</b> <span class="status-dot">{{ entry.status === 'featured' ? '精选策展' : '已发布' }}</span> {{ entry.updatedAt.slice(0, 10) }}</span>
            </span>
          </div>
        </div>
      </section>

      <div class="entry-grid">
        <!-- ============ 主栏 ============ -->
        <div class="entry-main">
          <InkTabs :model-value="tab" :tabs="tabItems" class="entry-tabs" @change="(k) => (tab = k)" />

          <!-- Tab：条目详情 -->
          <template v-if="tab === 'detail'">
            <section class="panel panel--intro">
              <div class="panel__head">
                <span class="panel__icon"><InkIcon name="doc" :size="18" /></span>
                <h2>条目简介</h2>
              </div>
              <div class="intro-layout">
                <p class="prose">{{ introText }}</p>
                <blockquote class="quote-card">
                  <div class="quote-card__text">
                    <p class="song-text">{{ folkQuote }}</p>
                    <footer>—— {{ entry.regionName }}民谚</footer>
                  </div>
                  <img class="quote-card__img" :src="quoteImg" alt="水墨山水凉亭插画" loading="lazy" />
                </blockquote>
              </div>
            </section>

            <section class="panel field-note">
              <div class="panel__head">
                <span class="panel__icon"><InkIcon name="edit" :size="18" /></span>
                <h2>田野记录</h2>
                <InkButton class="field-note__btn-desktop" size="sm" @click="tab = 'discuss'">
                  查看完整田野记录 <InkIcon name="arrowRight" :size="15" />
                </InkButton>
              </div>
              <div class="field-note__grid">
                <div class="field-note__text">
                  <p v-for="(p, i) in paragraphs" :key="i" class="prose">
                    <span v-if="i === 0" class="field-note__date">{{ entry.updatedAt.slice(0, 7) }} · </span>{{ p }}
                  </p>
                </div>
                <div class="field-note__media">
                  <img v-if="fieldNoteImg" :src="fieldNoteImg" alt="田野记录现场" loading="lazy" />
                  <CategoryCover v-else :category-key="entry.categoryKey" :seed="entry.id" height="100%" :show-glyph="false" />
                  <InkButton class="field-note__btn-mobile" size="sm" @click="tab = 'discuss'">
                    查看完整田野记录 <InkIcon name="arrowRight" :size="14" />
                  </InkButton>
                </div>
              </div>
            </section>

            <section class="panel panel--media">
              <div class="panel__head">
                <span class="panel__icon"><InkIcon name="image" :size="18" /></span>
                <h2>图片 / 音视频资料</h2>
                <RouterLink to="/entries" class="panel__more">查看全部（{{ mediaCount }}）<InkIcon name="arrowRight" :size="13" /></RouterLink>
              </div>
              <div class="media-grid">
                <figure v-for="(m, i) in entry.mediaList.length ? entry.mediaList : mediaPlaceholders" :key="i" class="media-card">
                  <div class="media-card__cover">
                    <!-- 真实媒体（docx 嵌入图 / Seedream 封面 / 学生投稿图）直接渲染，占位数据才回落分类封面 -->
                    <img
                      v-if="'url' in m && m.url"
                      :src="m.url"
                      :alt="m.caption ?? '田野资料'"
                      loading="lazy"
                      :class="{ vintage: 'vintage' in m && m.vintage }"
                    />
                    <CategoryCover v-else :category-key="entry.categoryKey" height="100%" :show-glyph="false" />
                    <span v-if="'type' in m && (m.type === 'video' || m.type === 'audio')" class="media-card__play">
                      <i><InkIcon :name="m.type === 'video' ? 'video' : 'audio'" :size="19" /></i>
                      <em>{{ m.type === 'video' ? '视频' : '音频' }}</em>
                    </span>
                  </div>
                  <figcaption class="media-card__caption">
                    <b>{{ m.caption ?? mediaPlaceholders[i]?.caption ?? '田野资料' }}</b>
                    <!-- 作者 / 年份仅占位样例数据自带；真实媒体（EntryMedia）无此元数据，不得借用占位文案 -->
                    <span v-if="'author' in m">{{ m.author }} · {{ m.date }}</span>
                  </figcaption>
                </figure>
                <div class="media-upload">
                  <InkIcon name="image" :size="30" />
                  <b>上传更多资料</b>
                  <span>支持图片 / 视频 / 音频</span>
                </div>
              </div>
            </section>

            <div class="duo-grid">
              <section class="panel ai-summary">
                <div class="panel__head">
                  <span class="panel__icon"><InkIcon name="spark" :size="18" /></span>
                  <h2>AI 摘要</h2>
                </div>
                <p>{{ aiSummary }}</p>
                <RouterLink to="/ai" class="ai-summary__link">
                  <InkButton size="sm"><span class="btn__text">查看 AI 深度解读</span> <InkIcon name="arrowRight" :size="14" /></InkButton>
                </RouterLink>
                <span class="ai-summary__bubble">问一问<br />更懂齐鲁</span>
                <img class="ai-summary__robot" :src="robotImg" alt="AI 助手吉祥物" loading="lazy" />
              </section>

              <section class="panel panel--map">
                <div class="panel__head">
                  <span class="panel__icon"><InkIcon name="mapPin" :size="18" /></span>
                  <h2>相关地图位置</h2>
                </div>
                <div class="street-map">
                  <EntryMiniMap
                    :adcode="entry.adcode"
                    :location="entry.location"
                    :title="entry.title"
                    :region-name="entry.regionName"
                    :height="236"
                    @city-hover="locCardVisible = $event"
                  />
                  <div class="loc-card" :class="{ 'is-visible': locCardVisible }">
                    <span class="loc-card__img">
                      <img v-if="locCover" :src="locCover" :alt="entry.title" loading="lazy" />
                      <CategoryCover v-else :category-key="entry.categoryKey" :seed="entry.id" height="100%" :show-glyph="false" />
                    </span>
                    <div>
                      <b>{{ entry.title }}</b>
                      <span>山东省{{ entry.regionName }}（WGS-84 坐标 {{ entry.location[0].toFixed(2) }}, {{ entry.location[1].toFixed(2) }}）</span>
                      <RouterLink to="/map">查看在地图中打开 →</RouterLink>
                    </div>
                  </div>
                </div>
              </section>
            </div>

            <!-- 移动端知识图谱（PC 版在右栏；≤860 经 order 重排到双栏与评论之间） -->
            <section class="panel graph-panel graph-panel--mobile">
              <div class="panel__head">
                <span class="panel__icon"><InkIcon name="share" :size="18" /></span>
                <h3>相关知识图谱</h3>
              </div>
              <KnowledgeGraph :center="entry.title" :nodes="graphNodes" />
            </section>

            <section class="panel panel--comments">
              <div class="panel__head comment-head">
                <span class="panel__icon"><InkIcon name="chat" :size="18" /></span>
                <h2>评论与续写记录（{{ comments.length }}）</h2>
                <InkButton size="sm" @click="tab = 'discuss'"><InkIcon name="edit" :size="14" /> 我也来续写</InkButton>
                <button class="panel__more" type="button" @click="tab = 'discuss'">查看全部 <InkIcon name="arrowRight" :size="13" /></button>
              </div>
              <EmptyState
                v-if="!comments.length"
                class="comment-empty"
                text="还没有评论与续写记录"
                hint="这段文化记忆等你来续写——点击右上角“我也来续写”抢首评"
              >
                <template #action>
                  <InkButton variant="outline" size="sm" @click="tab = 'discuss'"><InkIcon name="edit" :size="14" /> 抢先续写</InkButton>
                </template>
              </EmptyState>
              <ul v-else class="comment-list">
                <li v-for="c in comments.slice(0, 3)" :key="c.id" class="comment-item">
                  <span class="avatar" :style="{ background: avatarTone(c.author) }">{{ c.author.charAt(0) }}</span>
                  <div class="comment-item__body">
                    <div class="comment-item__head">
                      <b>{{ c.author }}</b>
                      <em class="comment-item__role">{{ c.role }}</em>
                      <time>{{ c.date }}</time>
                    </div>
                    <p class="comment-item__text">{{ c.content }}</p>
                    <div class="comment-item__foot">
                      <span><InkIcon name="heart" :size="15" /> {{ c.likes }}</span>
                      <button
                        v-if="canDeleteComment(c)"
                        type="button"
                        class="comment-item__del"
                        @click="onDeleteComment(c.id)"
                      >
                        <InkIcon name="close" :size="13" /> 删除
                      </button>
                    </div>
                  </div>
                </li>
              </ul>
            </section>
          </template>

          <!-- Tab：相关地图 -->
          <template v-else-if="tab === 'map'">
            <section class="panel panel--alt">
              <div class="panel__head">
                <span class="panel__icon"><InkIcon name="map" :size="18" /></span>
                <h2>{{ entry.regionName }}文化点位</h2>
              </div>
              <EntryMiniMap :adcode="entry.adcode" :location="entry.location" :title="entry.title" :region-name="entry.regionName" :height="420" />
              <div class="mini-address">
                <InkIcon name="mapPin" :size="18" />
                <div>
                  <strong>{{ entry.title }}</strong>
                  <p>山东省{{ entry.regionName }} · 定位精度：{{ { point: '精确点', town: '乡镇', district: '区县', city: '地市' }[entry.geoPrecision] }}</p>
                </div>
                <RouterLink to="/map" class="mini-address__link">进入全屏地图 <InkIcon name="arrowRight" :size="13" /></RouterLink>
              </div>
            </section>
            <section class="panel panel--alt">
              <div class="panel__head">
                <span class="panel__icon"><InkIcon name="location" :size="18" /></span>
                <h2>附近的文化条目</h2>
              </div>
              <EmptyState v-if="!nearby.length" text="该区域暂未收录其他条目" hint="去地图上点亮更多齐鲁文化点位" />
              <div v-else class="nearby-grid">
                <RouterLink v-for="n in nearby" :key="n.id" :to="`/entries/${n.id}`" class="nearby-item card hover-lift">
                  <span class="nearby-item__cover">
                    <CategoryCover :category-key="n.categoryKey" :seed="n.id" height="100%" :show-glyph="false" />
                  </span>
                  <p class="nearby-item__title">{{ n.title }}</p>
                  <p class="nearby-item__region">{{ n.regionName }} · {{ n.categoryLabel }}</p>
                </RouterLink>
              </div>
            </section>
          </template>

          <!-- Tab：讨论与续写 -->
          <template v-else>
            <section class="panel panel--alt">
              <div class="panel__head">
                <span class="panel__icon"><InkIcon name="edit" :size="18" /></span>
                <h2>我也来续写</h2>
              </div>
              <InkInput v-model="commentText" type="textarea" :rows="4" placeholder="记录你知道的故事、口述资料或调研发现…（登录后发布，即时展示）" />
              <div class="discuss-submit">
                <p class="discuss-submit__hint">续写内容经教师审核后将展示在条目讨论区</p>
                <InkButton :disabled="submitting" @click="submitComment">
                  <InkIcon name="send" :size="15" /> {{ submitting ? '提交中…' : '发布续写' }}
                </InkButton>
              </div>
            </section>
            <section class="panel panel--alt">
              <div class="panel__head">
                <span class="panel__icon"><InkIcon name="chat" :size="18" /></span>
                <h2>讨论与续写记录（{{ comments.length }}）</h2>
              </div>
              <EmptyState
                v-if="!comments.length"
                class="comment-empty"
                text="讨论区还是一张白纸"
                hint="发布第一条续写，让这段记忆被更多人看见"
              />
              <ul v-else class="comment-list">
                <li v-for="c in comments" :key="c.id" class="comment-item">
                  <span class="avatar" :style="{ background: avatarTone(c.author) }">{{ c.author.charAt(0) }}</span>
                  <div class="comment-item__body">
                    <div class="comment-item__head">
                      <b>{{ c.author }}</b>
                      <em class="comment-item__role">{{ c.role }}</em>
                      <time>{{ c.date }}</time>
                    </div>
                    <p class="comment-item__text">{{ c.content }}</p>
                    <div class="comment-item__foot">
                      <span><InkIcon name="heart" :size="15" /> {{ c.likes }}</span>
                      <button
                        v-if="canDeleteComment(c)"
                        type="button"
                        class="comment-item__del"
                        @click="onDeleteComment(c.id)"
                      >
                        <InkIcon name="close" :size="13" /> 删除
                      </button>
                    </div>
                  </div>
                </li>
              </ul>
            </section>
          </template>
        </div>

        <!-- ============ 侧栏（移动端经 display:contents 重排进主列） ============ -->
        <aside class="entry-side">
          <section class="panel cite-panel">
            <div class="panel__head">
              <span class="panel__icon"><InkIcon name="doc" :size="18" /></span>
              <h3>引用信息</h3>
              <button class="chip" type="button" @click="copyText(gb, 'GB/T 7714 引用')">复制</button>
            </div>
            <dl class="cite-block">
              <div class="cite-row"><dt>条目标题</dt><dd>{{ entry.title }}</dd></div>
              <div class="cite-row"><dt>标准引用格式</dt><dd>{{ gb }}</dd></div>
              <div class="cite-row"><dt>APA格式</dt><dd>{{ apa }}</dd></div>
            </dl>
          </section>

          <section v-if="review" class="panel review-panel">
            <div class="panel__head">
              <span class="panel__icon"><InkIcon name="school" :size="18" /></span>
              <h3>教师策展评语</h3>
            </div>
            <div class="review-card">
              <span class="avatar" :style="{ background: avatarTone(review.teacherName) }">{{ review.teacherName.charAt(0) }}</span>
              <div class="review-card__who">
                <b>{{ review.teacherName }}</b>
                <span>{{ review.school }}</span>
              </div>
            </div>
            <p class="review-card__text">{{ review.content }}</p>
            <time class="review-card__date">{{ review.date }}</time>
          </section>

          <section class="panel graph-panel graph-panel--rail">
            <div class="panel__head">
              <span class="panel__icon"><InkIcon name="share" :size="18" /></span>
              <h3>相关知识图谱</h3>
              <button class="panel__more" type="button" @click="common.showToast('大图模式将在阶段 6 提供', 'info')">查看大图 <InkIcon name="arrowRight" :size="13" /></button>
            </div>
            <KnowledgeGraph :center="entry.title" :nodes="graphNodes" />
          </section>

          <section class="panel related-panel">
            <div class="panel__head">
              <span class="panel__icon"><InkIcon name="star" :size="18" /></span>
              <h3>相关条目推荐</h3>
              <button class="panel__more" type="button" @click="shuffleRecommend"><InkIcon name="refresh" :size="14" /> 换一换</button>
            </div>
            <div class="rel-list">
              <EntryCard v-for="r in railRecommend" :key="r.id" :entry="r" variant="strip" />
            </div>
          </section>
        </aside>
      </div>
    </div>
    <EmptyState v-else text="条目不存在或已下线" hint="回到条目列表浏览更多齐鲁文化内容">
      <template #action><RouterLink to="/entries"><InkButton variant="outline">返回文化条目</InkButton></RouterLink></template>
    </EmptyState>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

// ---------- 页面容器（entry.css entry-wrap） ----------
.entry-wrap {
  padding-top: 22px;
  padding-bottom: 10px;
}

// ---------- 首载整页骨架（结构对齐真实版式：Hero 440px / 操作条 / Tabs / 1fr+322px 两栏） ----------
.detail-skel {
  &__crumb {
    display: block;
    margin-bottom: 12px;
  }
  &__hero {
    position: relative;
    height: 440px;
    border-radius: $radius-xl;
    overflow: hidden;
    box-shadow: $shadow-base;
    border: $border-light;
    display: flex;
    align-items: flex-end;
  }
  &__hero-text {
    position: relative;
    z-index: 1;
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 26px;
    width: 100%;
  }
  &__tags {
    display: flex;
    gap: 8px;
    margin-top: 2px;
  }
  &__bar {
    display: flex;
    align-items: center;
    gap: 12px;
    background: rgba(255, 255, 255, 0.97);
    border: $border-light;
    border-top: 0;
    border-radius: 0 0 $radius-xl $radius-xl;
    padding: 14px 26px 16px;
  }
  &__bar-meta {
    margin-left: auto;
    display: flex;
    align-items: center;
    gap: 10px;
  }
  &__tabs {
    display: flex;
    gap: 22px;
    padding: 12px 0;
    border-bottom: $border-light;
    margin-top: 18px;
  }
  &__grid {
    margin-top: 20px;
    display: grid;
    grid-template-columns: minmax(0, 1fr) 322px;
    gap: 18px;
    align-items: start;
  }
  &__main,
  &__side {
    display: flex;
    flex-direction: column;
    gap: 18px;
    min-width: 0;
  }
  &__panel {
    padding: 20px 22px;
  }
  &__head {
    display: flex;
    align-items: center;
    gap: 9px;
    margin-bottom: 14px;
  }
  &__line {
    display: block;

    + .detail-skel__line { margin-top: 8px; }
  }
}

// ---------- 面包屑（components.css breadcrumb） ----------
.breadcrumb {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
  font-size: $fs-sm;
  color: $color-ink-500;

  svg { width: 15px; height: 15px; }
  a { color: $color-primary-600; &:hover { text-decoration: underline; } }
  .sep { color: $color-ink-400; }
  [aria-current] { color: $color-ink-800; font-weight: 600; }
}

// ---------- 朱砂印章（base.css seal） ----------
.seal {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(160deg, #d4503f, $color-cinnabar-600);
  color: #fff7f0;
  font-family: $font-brush;
  border-radius: $radius-sm;
  box-shadow: inset 0 0 0 1.5px rgba(255, 240, 235, 0.55), 0 2px 6px rgba(169, 50, 38, 0.35);
  line-height: 1.05;
  text-align: center;
}

// ---------- 姓氏字牌头像（base.css avatar） ----------
.avatar {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: $fs-sm;
  font-weight: 700;
  color: #fff;
  flex: none;
  box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.6);
}

// ---------- 状态点（components.css status-dot） ----------
.status-dot {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: $fs-sm;
  font-weight: 600;

  &::before {
    content: '';
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: $color-jade-500;
    box-shadow: 0 0 0 3px rgba(53, 138, 122, 0.15);
  }
}

// ---------- 详情 Hero：全幅照片 + 白色操作条 ----------
.entry-hero {
  position: relative;
  margin-top: 14px;
  border-radius: $radius-xl;
  overflow: hidden;
  box-shadow: $shadow-base;
  border: $border-light;
  background: $color-card;
  display: flex;
  flex-direction: column;

  &__stage { position: relative; height: 440px; }

  &__bg {
    position: absolute;
    inset: 0;
    img { width: 100%; height: 100%; object-fit: cover; }
  }

  &__veil {
    position: absolute;
    inset: 0;
    background:
      linear-gradient(90deg, rgba(16, 42, 61, 0) 30%, rgba(16, 42, 61, 0.55) 64%, rgba(16, 42, 61, 0.72) 100%),
      linear-gradient(180deg, rgba(16, 42, 61, 0.22) 0%, rgba(16, 42, 61, 0) 32%, rgba(16, 42, 61, 0.28) 72%, rgba(16, 42, 61, 0.58) 100%);
  }

  &__topicons { display: none; }

  &__body {
    position: absolute;
    right: 4.5%;
    top: 50%;
    transform: translateY(-50%);
    width: 52%;
    color: #fff;
  }

  &__title-row { display: flex; align-items: flex-start; gap: 12px; }

  &__title {
    font-family: $font-brush;
    font-weight: 400;
    font-size: 42px;
    color: #fff;
    letter-spacing: 0.06em;
    line-height: 1.2;
    text-shadow: 0 2px 12px rgba(0, 0, 0, 0.4);
  }

  // 间隔号单独走 sans：毛笔字体缺 U+00B7 时退化为满 em 黑盒
  &__dot {
    align-self: center;
    font-family: $font-sans;
    font-size: 0.46em;
    font-weight: 400;
    margin: 0 0.12em;
  }

  &__seal {
    writing-mode: vertical-rl;
    padding: 5px 4px;
    border-radius: 5px;
    font-size: $fs-base;
    letter-spacing: 2px;
    flex: none;
  }

  &__subtitle {
    margin-top: 10px;
    font-family: $font-song;
    font-size: $fs-lg;
    font-weight: 700;
    color: rgba(255, 255, 255, 0.95);
    letter-spacing: 0.08em;
  }

  &__intro {
    margin-top: 10px;
    font-size: $fs-base;
    color: rgba(255, 255, 255, 0.92);
    line-height: 1.8;
  }

  &__tags {
    display: flex;
    flex-wrap: wrap;
    gap: 9px;
    margin-top: 14px;

    // 参考版 tag-chip 在深色照片上改白描边半透底
    :deep(.ink-tag) {
      background: rgba(255, 255, 255, 0.14);
      border: 1px solid rgba(255, 255, 255, 0.45);
      color: #fff;
    }
  }

  &__bar {
    position: relative;
    background: rgba(255, 255, 255, 0.97);
    padding: 14px 26px 16px;
  }

  &__actions {
    display: flex;
    gap: 12px;

    .btn { padding: 9px 22px; }
    :deep(.ink-btn) { flex: none; padding: 9px 22px; }
  }

  &__meta {
    margin-top: 12px;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px 26px;
    font-size: $fs-sm;
    color: $color-ink-600;

    .meta-group { display: inline-flex; align-items: center; gap: 8px; min-width: 0; }
    .meta-ico {
      width: 30px;
      height: 30px;
      border-radius: 50%;
      display: grid;
      place-items: center;
      background: $color-primary-50;
      color: $color-primary-600;
      flex: none;
    }
    b { color: $color-ink-800; }
  }
}

// 收藏 / 分享按钮（entry.css btn--fav / btn--share）
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 9px 20px;
  border-radius: $radius-pill;
  font-size: $fs-base;
  font-weight: 600;
  white-space: nowrap;
  transition: transform $transition-base, box-shadow $transition-base,
    background-color $transition-base, border-color $transition-base;

  &:active { transform: translateY(1px); }
}
.btn--fav {
  color: $color-cinnabar-600;
  background: #fff;
  border: 1.5px solid rgba(200, 64, 47, 0.35);

  &:hover { background: $color-cinnabar-50; border-color: $color-cinnabar-400; }
  // 已收藏：朱砂渐变实心（对齐参考 entry.js 收藏切换态）
  &.is-active {
    color: #fff;
    background: linear-gradient(140deg, $color-cinnabar-400, $color-cinnabar-600);
    border-color: transparent;
  }
}
.btn--share {
  color: $color-primary-700;
  background: #fff;
  border: 1.5px solid rgba(31, 85, 122, 0.3);

  &:hover { background: $color-primary-50; }
}

// 移动端 Hero 顶部圆钮（entry.css entry-topbtn）
.entry-topicons__right { display: flex; gap: 10px; }
.entry-topbtn {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: rgba(255, 255, 255, 0.82);
  color: $color-primary-800;
  box-shadow: 0 2px 8px rgba(16, 42, 61, 0.18);

  svg { width: 20px; height: 20px; }
  &--back svg { transform: rotate(180deg); }
}

// ---------- 主体两栏（entry.css entry-grid） ----------
.entry-grid {
  margin-top: 20px;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 322px;
  gap: 18px;
  align-items: stretch;
}
.entry-main {
  min-width: 0;
  display: flex;
  flex-direction: column;
}
// 主列最后一个面板自动撑满剩余高度，使左右两栏底部对齐
.entry-main > .panel:last-child {
  flex: 1;
  display: flex;
  flex-direction: column;
}
.entry-side > .panel:last-child { flex: 1; }
.entry-side { display: flex; flex-direction: column; gap: 18px; min-width: 0; }
// 评论面板空状态 / 列表在面板内垂直填满，提示居中展示
.comment-empty {
  flex: 1;
  justify-content: center;
}
.entry-tabs { margin-bottom: 20px; }

// ---------- 内容面板（components.css panel） ----------
.panel {
  background: rgba(255, 254, 251, 0.95);
  border: $border-light;
  border-radius: $radius-lg;
  box-shadow: $shadow-sm;
  padding: 22px 24px;

  &__head {
    display: flex;
    align-items: center;
    gap: 9px;
    margin-bottom: 14px;

    h2, h3 { font-size: $fs-lg; font-weight: 800; color: $color-ink-900; }
  }

  &__icon {
    width: 32px;
    height: 32px;
    border-radius: $radius-base;
    display: grid;
    place-items: center;
    color: #fff;
    background: linear-gradient(145deg, $color-primary-500, $color-primary-700);
    flex: none;
  }

  &__more {
    margin-left: auto;
    font-size: $fs-sm;
    color: $color-primary-600;
    display: inline-flex;
    align-items: center;
    gap: 2px;

    &:hover { text-decoration: underline; }
    svg { width: 15px; height: 15px; }
  }
}
// 主栏纵向节奏：面板间 18px（双栏组整体也占一份节奏）
.entry-main > .panel + .panel,
.entry-side .panel + .panel { margin-top: 18px; }
.entry-main > .duo-grid { margin-top: 18px; }
.entry-main > .duo-grid + .panel { margin-top: 18px; }

// ---------- 简介 + 水墨名言卡 ----------
.intro-layout {
  display: grid;
  grid-template-columns: 1fr 300px;
  gap: 20px;
  align-items: stretch;
}
.prose {
  font-size: 14.5px;
  line-height: 2;
  color: $color-ink-700;
  text-align: justify;
}
.quote-card {
  border-radius: $radius-base;
  border: 1px solid $color-paper-300;
  background: linear-gradient(160deg, rgba(253, 251, 245, 0.92), rgba(243, 236, 217, 0.6));
  display: flex;
  flex-direction: column;
  padding: 0;
  overflow: hidden;
  margin: 0;

  &__text {
    padding: 22px 18px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    flex: 1;
  }
  p {
    font-family: $font-song;
    font-size: 19px;
    font-weight: 700;
    color: $color-ink-800;
    line-height: 1.9;
    letter-spacing: 0.06em;
    text-align: center;
  }
  footer { margin-top: 12px; font-size: $fs-sm; color: $color-ink-500; text-align: center; }
  &__img { width: 100%; height: 150px; object-fit: cover; object-position: right bottom; flex: none; }
}

// ---------- 田野记录：桌面按钮在面板头部右侧，配图仅移动版展示 ----------
.field-note {
  &__btn-desktop { margin-left: auto; padding: 8px 18px; font-size: $fs-sm; white-space: nowrap; }
  &__btn-mobile { display: none; }
  &__grid { display: block; }
  &__media { display: none; }
  &__date { color: $color-primary-600; font-weight: 600; }
  .prose + .prose { margin-top: 12px; }
}

// ---------- 媒体网格 ----------
.media-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 14px; }
.media-card {
  border-radius: $radius-base;
  overflow: hidden;
  cursor: pointer;
  transition: transform $transition-base;

  &:hover { transform: translateY(-3px); }

  &__cover {
    position: relative;
    aspect-ratio: 4 / 3;

    img { width: 100%; height: 100%; object-fit: cover; }
    .vintage { filter: grayscale(0.92) contrast(0.92) sepia(0.25); }
  }

  &__play {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    background: rgba(16, 42, 61, 0.28);

    i {
      width: 42px;
      height: 42px;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.92);
      display: grid;
      place-items: center;
      color: $color-primary-700;
      font-style: normal;
    }
    em {
      position: absolute;
      right: 8px;
      bottom: 8px;
      font-style: normal;
      font-size: 11.5px;
      font-weight: 700;
      color: #fff;
      background: rgba(16, 42, 61, 0.72);
      padding: 2px 7px;
      border-radius: $radius-pill;
    }
  }

  &__caption {
    padding: 9px 4px 2px;

    b { display: block; font-size: $fs-sm; color: $color-ink-800; @include ellipsis; }
    span { font-size: 11.5px; color: $color-ink-400; }
  }
}
.media-upload {
  border: 1.5px dashed rgba(31, 85, 122, 0.35);
  border-radius: $radius-base;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 150px;
  color: $color-primary-600;
  background: $color-primary-50;
  cursor: pointer;
  text-align: center;
  transition: border-color $transition-base, background $transition-base;

  &:hover { border-color: $color-primary-500; background: $color-primary-100; }
  b { font-size: $fs-sm; }
  span { font-size: 11.5px; color: $color-ink-500; }
}

// ---------- AI 摘要 + 地图 双栏 ----------
.duo-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; }
.ai-summary {
  position: relative;
  overflow: hidden;

  p {
    font-size: 13.5px;
    line-height: 1.95;
    color: $color-ink-700;
    padding-right: 108px;
    position: relative;
    z-index: 2;
  }

  &__link {
    display: inline-block;
    margin-top: 14px;
    position: relative;
    z-index: 2;

    :deep(.ink-btn) { padding: 8px 16px; font-size: $fs-sm; }
  }

  &__robot {
    position: absolute;
    right: 10px;
    bottom: 6px;
    width: 104px;
    z-index: 1;
    object-fit: contain;
    pointer-events: none;
  }

  &__bubble { display: none; }
}

// ---------- 地图面板：真实迷你地图 + 浮卡 ----------
.street-map {
  position: relative;
  height: 236px;
  border-radius: $radius-base;
  overflow: hidden;
  border: 1px solid rgba(31, 85, 122, 0.15);

  :deep(.ink-map) { height: 100% !important; border: 0; border-radius: 0; background: transparent; box-shadow: none; }
}
.loc-card {
  position: absolute;
  right: 12px;
  bottom: 12px;
  left: 34%;
  display: flex;
  gap: 10px;
  align-items: center;
  background: rgba(255, 255, 255, 0.96);
  border-radius: 12px;
  padding: 10px;
  box-shadow: $shadow-base;
  // 默认隐藏：仅当鼠标悬停在地图高亮市上时淡入
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
  transform: translateY(6px);
  transition: opacity 0.25s ease, transform 0.25s ease, visibility 0.25s ease;

  &.is-visible {
    opacity: 1;
    visibility: visible;
    pointer-events: auto;
    transform: translateY(0);
  }

  &__img {
    width: 86px;
    height: 64px;
    border-radius: 8px;
    overflow: hidden;
    flex: none;

    img { width: 100%; height: 100%; object-fit: cover; }
  }
  > div {
    min-width: 0;
    flex: 1;

    b { font-size: 13.5px; color: $color-ink-900; display: block; @include ellipsis; }
    span { font-size: 11.5px; color: $color-ink-500; line-height: 1.6; display: block; margin: 2px 0 6px; }
    a { font-size: $fs-xs; color: $color-primary-600; font-weight: 600; white-space: nowrap; }
  }
}

// ---------- 评论 ----------
.comment-item {
  display: flex;
  gap: 12px;
  padding: 16px 0;
  border-bottom: 1px dashed rgba(28, 43, 51, 0.1);

  &:last-of-type { border-bottom: 0; }

  &__body { flex: 1; min-width: 0; }
  &__head {
    display: flex;
    align-items: baseline;
    gap: 10px;

    b { font-size: $fs-base; color: $color-ink-900; }
    time { font-size: $fs-xs; color: $color-ink-400; }
  }
  &__role {
    font-style: normal;
    font-size: $fs-xs;
    color: $color-jade-700;
    background: $color-jade-50;
    padding: 1px 8px;
    border-radius: $radius-pill;
  }
  &__text { margin-top: 5px; font-size: 13.5px; line-height: 1.8; color: $color-ink-700; }
  &__foot {
    margin-top: 8px;
    display: flex;
    gap: 18px;
    font-size: 12.5px;
    color: $color-ink-500;

    span {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      cursor: pointer;
      &:hover { color: $color-cinnabar-500; }
    }
    svg { width: 15px; height: 15px; }
  }

  &__del {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    color: $color-ink-400;
    transition: color $transition-base;
    &:hover { color: $color-danger; }
  }
}
.comment-head {
  :deep(.ink-btn) { margin-left: auto; padding: 7px 16px; font-size: $fs-sm; }
  .panel__more { margin-left: 14px; }
}

// ---------- 侧栏：引用信息 ----------
.chip {
  display: inline-flex;
  align-items: center;
  padding: 6px 14px;
  border-radius: $radius-pill;
  border: 1px solid rgba(31, 85, 122, 0.2);
  background: #fff;
  color: $color-ink-700;
  font-size: $fs-sm;
  cursor: pointer;
  transition: all $transition-base;

  &:hover { border-color: $color-primary-400; color: $color-primary-600; }
}
.cite-panel {
  .panel__head { margin-bottom: 4px; }
  .chip { margin-left: auto; padding: 4px 12px; }
}
.cite-block {
  border-radius: $radius-base;
  background: $color-primary-50;
  border: 1px solid rgba(31, 85, 122, 0.12);
  padding: 12px 14px;
  margin-top: 10px;
}
.cite-row {
  display: grid;
  grid-template-columns: 76px 1fr;
  gap: 8px;
  font-size: 12.5px;
  line-height: 1.7;
  padding: 7px 0;

  & + & { border-top: 1px dashed rgba(31, 85, 122, 0.15); }
  dt { color: $color-ink-500; }
  dd { margin: 0; color: $color-ink-700; word-break: break-all; }
}

// ---------- 侧栏：教师策展评语 ----------
.review-card {
  display: flex;
  gap: 12px;

  .avatar { width: 42px; height: 42px; font-size: 15px; }
  &__who { flex: 1; min-width: 0; }
  b { font-size: $fs-base; color: $color-ink-900; display: block; }
  span { font-size: $fs-xs; color: $color-ink-500; }
  &__text {
    margin-top: 10px;
    font-size: $fs-sm;
    line-height: 1.9;
    color: $color-ink-700;
    @include ellipsis-multi(6);
  }
  &__date { display: block; text-align: right; font-size: $fs-xs; color: $color-ink-400; margin-top: 8px; }
}

// ---------- 侧栏：知识图谱 / 相关条目 ----------
.graph-panel--mobile { display: none; }
.rel-list { display: flex; flex-direction: column; gap: 10px; }

// ---------- 地图 Tab / 续写 Tab 附属块 ----------
.mini-address {
  display: flex;
  gap: $sp-3;
  margin-top: $sp-3;
  padding: $sp-3;
  border-radius: $radius-base;
  background: $color-paper-100;
  color: $color-primary-600;

  strong { display: block; font-size: $fs-sm; color: $color-ink-900; }
  p { font-size: $fs-xs; color: $color-ink-500; margin-top: 2px; }

  &__link {
    margin-left: auto;
    align-self: center;
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    gap: 2px;
    font-size: $fs-sm;
    color: $color-primary-600;
    white-space: nowrap;
  }
}
.nearby-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }
.nearby-item {
  padding: 0;
  overflow: hidden;

  &__cover {
    display: block;
    aspect-ratio: 4 / 3;
    border-radius: $radius-sm;
    overflow: hidden;
    box-shadow: $shadow-xs;
  }
  &__title {
    padding: 8px 10px 0;
    font-size: $fs-xs;
    font-weight: 600;
    color: $color-ink-800;
    line-height: 1.4;
    @include ellipsis-multi(2);
  }
  &__region {
    padding: 2px 10px 10px;
    font-size: 10.5px;
    color: $color-ink-400;
    @include ellipsis;
  }
}
.discuss-submit {
  @include flex-between;
  gap: $sp-3;
  margin-top: $sp-4;

  &__hint { font-size: $fs-xs; color: $color-ink-400; }
}

// ---------- 桌面档（>860px）：左图右文、操作 / 元信息浮于图片右下 ----------
@media (min-width: 861px) {
  .entry-hero__stage { height: 430px; }
  .entry-hero__veil {
    background:
      linear-gradient(90deg, rgba(16, 42, 61, 0) 34%, rgba(16, 42, 61, 0.42) 58%, rgba(16, 42, 61, 0.74) 100%),
      linear-gradient(180deg, rgba(16, 42, 61, 0.18) 0%, rgba(16, 42, 61, 0) 30%, rgba(16, 42, 61, 0.34) 66%, rgba(16, 42, 61, 0.62) 100%);
  }
  .entry-hero__body { top: 36%; width: 50%; }
  .entry-hero__bar {
    position: absolute;
    right: 4.5%;
    bottom: 26px;
    width: 50%;
    z-index: 3;
    padding: 0;
    background: transparent;
  }
  .entry-hero__actions {
    gap: 12px;
    .btn { flex: none; padding: 10px 22px; }
    :deep(.ink-btn) { flex: none; padding: 10px 22px; }
  }
  .entry-hero__meta {
    margin-top: 16px;
    gap: 8px 20px;
    color: rgba(255, 255, 255, 0.92);

    b { color: #fff; }
    .meta-ico { background: rgba(255, 255, 255, 0.18); color: #fff; }
  }
  .quote-card {
    flex-direction: row;
    &__img { width: 46%; height: auto; min-height: 100%; }
  }
  .field-note__grid { display: block; }
  .field-note__media { display: none; }
}

// ---------- 响应式：平板 ----------
@media (max-width: 1180px) {
  .entry-grid { grid-template-columns: 1fr; }
  .intro-layout { grid-template-columns: 1fr; }
  .quote-card {
    flex-direction: row;
    &__img { width: 42%; height: auto; min-height: 100%; }
  }
}

// ---------- 响应式：手机（对照 手机版4 原型） ----------
@media (max-width: 860px) {
  .entry-wrap { padding-top: 12px; }

  // 面包屑让位给 Hero 顶部返回钮
  .entry-breadcrumb { display: none; }

  // 全出血 Hero：上移到透明顶栏之下、左右铺满视口（-14px 对齐全局 container 移动内边距）
  .entry-hero {
    margin-top: -60px;
    margin-inline: -14px;
    border-radius: 0;
    border: 0;
  }
  .entry-hero__stage { height: 372px; }
  .entry-hero__veil {
    background: linear-gradient(180deg, rgba(16, 42, 61, 0.12) 0%, rgba(16, 42, 61, 0.08) 34%, rgba(16, 42, 61, 0.72) 100%);
  }
  .entry-hero__topicons {
    display: flex;
    align-items: center;
    justify-content: space-between;
    position: absolute;
    top: 12px;
    left: 12px;
    right: 12px;
    z-index: 4;
  }
  .entry-hero__body {
    left: 16px;
    right: 16px;
    width: auto;
    top: auto;
    bottom: 16px;
    transform: none;
  }
  .entry-hero__title { font-size: 31px; }
  .entry-hero__subtitle { font-size: 14.5px; margin-top: 6px; }
  .entry-hero__intro {
    font-size: 12.5px;
    line-height: 1.7;
    @include ellipsis-multi(2);
  }
  .entry-hero__tags {
    margin-top: 10px;
    gap: 7px;
    :deep(.ink-tag) { font-size: 11.5px; padding: 4px 10px; }
  }
  .entry-hero__bar { padding: 12px 16px 14px; }
  .entry-hero__actions {
    gap: 9px;
    .btn { padding: 9px 8px; font-size: $fs-sm; flex: 1; justify-content: center; }
    :deep(.ink-btn) { padding: 9px 8px; font-size: $fs-sm; flex: 1; justify-content: center; }
  }
  .entry-hero__meta {
    margin-top: 12px;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
    font-size: 10.5px;
    line-height: 1.45;

    .meta-group { align-items: flex-start; gap: 5px; }
    .avatar { width: 26px; height: 26px; font-size: 11px; }
    .meta-ico { width: 24px; height: 24px; svg { width: 13px; height: 13px; } }
  }

  // 主栏 / 侧栏解包，按原型顺序重排；stretch 覆盖桌面档遗留的 align-items:start
  .entry-grid {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 14px;
    margin-top: 14px;
  }
  .entry-main, .entry-side { display: contents; }
  .entry-tabs { order: 1; }
  .panel--intro { order: 2; }
  .field-note { order: 3; }
  .panel--media { order: 4; }
  .duo-grid { order: 5; }
  .graph-panel--mobile { order: 6; display: block; }
  .panel--comments { order: 7; }
  .related-panel { order: 8; }
  .panel--alt { order: 2; }
  .cite-panel, .review-panel, .graph-panel--rail { display: none; }
  .entry-grid .panel { min-width: 0; }
  .entry-grid .panel + .panel,
  .entry-grid .duo-grid,
  .entry-grid .duo-grid + .panel { margin-top: 0; }
  .entry-grid .panel__head h2,
  .entry-grid .panel__head h3 { min-width: 0; }
  .panel { padding: 16px; }

  // 简介 + 民谚：文左画右
  .intro-layout { grid-template-columns: 1.25fr 1fr; gap: 10px; }
  .quote-card {
    flex-direction: column;
    &__text { padding: 12px 10px; }
    p { font-size: $fs-sm; line-height: 1.7; }
    footer { font-size: 10.5px; margin-top: 8px; }
    &__img { width: 100%; height: 108px; }
  }

  // 田野记录：文左图右，按钮在图下
  .field-note__btn-desktop { display: none; }
  .field-note__btn-mobile { display: inline-flex; width: 100%; margin-top: 10px; padding: 8px; font-size: $fs-xs; white-space: nowrap; }
  .field-note__grid { display: grid; grid-template-columns: 1.55fr 1fr; gap: 12px; align-items: stretch; }
  .field-note__media {
    display: flex;
    flex-direction: column;

    img {
      display: block;
      width: 100%;
      flex: 1;
      min-height: 0;
      aspect-ratio: 4 / 3;
      object-fit: cover;
      border-radius: $radius-base;
    }
    // CategoryCover 根节点带内联 height，需 !important 覆盖后交给 flex 拉伸
    :deep(.cat-cover) { flex: 1; min-height: 0; aspect-ratio: 4 / 3; height: auto !important; border-radius: $radius-base; }
  }
  .field-note .prose { font-size: 12.5px; line-height: 1.85; }

  // 4 卡同排，上传位仅桌面保留
  .media-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
  .media-upload { display: none; }
  .media-card__caption {
    padding: 5px 2px 2px;
    b {
      font-size: 10.5px;
      line-height: 1.35;
      white-space: normal;
      @include ellipsis-multi(2);
    }
    span { font-size: 9.5px; }
  }
  .media-card__play em { font-size: 9px; }

  // 双栏窄卡：收紧内边距，标题防竖排
  .duo-grid {
    grid-template-columns: 1fr 1fr;
    gap: 10px;

    .panel { padding: 14px 12px; }
    .panel__head { gap: 7px; margin-bottom: 10px; }
    .panel__icon { width: 28px; height: 28px; svg { width: 16px; height: 16px; } }
    .panel__head h2 { min-width: 0; font-size: 15px; line-height: 1.35; }
  }

  // AI 摘要：正文与按钮限定左区，机器人 + 气泡在右区上下排布
  .ai-summary {
    p {
      padding-right: 45%;
      font-size: $fs-xs;
      @include ellipsis-multi(4);
    }
    &__robot { width: 56px; right: 8px; bottom: 38px; }
    &__bubble {
      display: block;
      position: absolute;
      right: 6px;
      bottom: 86px;
      z-index: 2;
      background: #fff;
      border: 1px solid rgba(31, 85, 122, 0.22);
      border-radius: 10px 10px 10px 4px;
      padding: 3px 6px;
      font-family: $font-song;
      font-size: 9.5px;
      font-weight: 700;
      color: $color-primary-700;
      line-height: 1.45;
      transform: rotate(-6deg);
      box-shadow: $shadow-xs;
    }
    // 窄卡按钮：短文案单行，避开右下角机器人
    &__link :deep(.ink-btn) {
      padding: 7px 10px;
      font-size: 10.5px;
      white-space: nowrap;
      line-height: 1.3;
      svg { display: none; }
    }
    .btn__text {
      font-size: 0;
      &::before { content: 'AI 深度解读'; font-size: 10.5px; }
    }
  }

  // 地图：容器高度自适应，地图定高，信息卡流内排到图下
  .street-map {
    height: auto;
    overflow: visible;
    border: 0;
    :deep(.mini-map) { height: 104px !important; border-radius: $radius-base; }
  }
  .loc-card {
    position: static;
    margin-top: 8px;
    padding: 7px;
    gap: 7px;
    box-shadow: none;
    border: 1px solid rgba(31, 85, 122, 0.14);

    &__img { width: 44px; height: 44px; }
    > div {
      b { font-size: 11px; }
      span {
        font-size: 9px;
        margin: 1px 0 3px;
        line-height: 1.4;
        @include ellipsis-multi(2);
      }
      a { font-size: 10.5px; white-space: normal; line-height: 1.4; }
    }
  }

  // 图谱：共享组件在 ≤860 统一回落横向节点链（组件自身断点 768，这里补齐 769–860 档的链样式）
  .graph-panel {
    :deep(.kgraph__radial) { display: none; }
    :deep(.kgraph__chain) {
      display: flex;
      gap: $sp-2;
      overflow-x: auto;
      padding: $sp-2 0;
      @include slim-scroll;
    }
    :deep(.kgraph__center--chain) { position: static; transform: none; max-width: none; }
    :deep(.kgraph__chain-node) {
      flex-shrink: 0;
      padding: 6px 12px;
      border-radius: $radius-pill;
      background: $color-card;
      border: 1px solid $color-paper-300;

      strong { font-size: $fs-xs; color: $color-ink-800; }
      em { font-size: 11px; font-style: normal; color: $color-ink-400; }
    }
  }

  // 相关推荐：横滑 strip 卡
  .rel-list {
    flex-direction: row;
    overflow-x: auto;
    gap: 10px;
    padding-bottom: 4px;
    width: 100%;
    min-width: 0;
    max-width: 100%;

    &::-webkit-scrollbar { display: none; }
    :deep(.entry-card--strip) { flex: 0 0 236px; }
  }

  // 评论区头部紧凑单行
  .comment-head {
    flex-wrap: nowrap;
    gap: 4px;

    > .panel__icon { display: none; }
    h2 { flex: none; margin: 0; font-size: $fs-sm; white-space: nowrap; letter-spacing: 0; }
    :deep(.ink-btn) {
      margin-left: auto;
      padding: 6px 8px;
      font-size: 11px;
      gap: 3px;
      white-space: nowrap;
      flex: none;
      svg { width: 12px; height: 12px; }
    }
    .panel__more { margin-left: 6px; font-size: 11px; white-space: nowrap; flex: none; }
  }

  .nearby-grid { grid-template-columns: 1fr 1fr; }
}
</style>

<style lang="scss">
// 条目页移动端顶栏 / 页脚适配（对齐参考 entry.css 的 .page-entry 作用域规则）。
// 用 body:has(.entry-wrap) 限定仅详情页生效，不改全局 styles/ 与共享布局组件；
// 不支持 :has 的浏览器整条忽略，退回常规顶栏，无副作用。
@media (max-width: 860px) {
  body:has(.entry-wrap) {
    // 浅渐变底保证品牌字在深色调照片上可读
    .app-header {
      background: linear-gradient(180deg, rgba(245, 249, 252, 0.94) 0%, rgba(245, 249, 252, 0.72) 58%, rgba(245, 249, 252, 0) 100%);
    }
    // 搜索行隐藏，让位给全出血 Hero（返回 / 搜索钮已移入 Hero 顶部）
    .app-header .header-search { display: none; }
    .app-header .app-header__bar { padding-left: 54px; }
    // 移动原型无页脚
    .app-footer { display: none; }
  }
}
</style>
