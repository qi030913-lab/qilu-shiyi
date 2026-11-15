<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import InkTabs, { type TabItem } from '@/components/ink/InkTabs.vue'
import InkButton from '@/components/ink/InkButton.vue'
import InkInput from '@/components/ink/InkInput.vue'
import InkTag from '@/components/ink/InkTag.vue'
import InkIcon from '@/components/common/InkIcon.vue'
import EmptyState from '@/components/ink/EmptyState.vue'
import LoadingBlock from '@/components/ink/LoadingBlock.vue'
import CategoryCover from '@/components/common/CategoryCover.vue'
import EntryMiniMap from '@/components/maps/EntryMiniMap.vue'
import KnowledgeGraph, { type GraphNode } from '@/components/common/KnowledgeGraph.vue'
import {
  createClaim,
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
  { caption: '现场活动影像', author: '研学小组', date: '2026' },
  { caption: '传统手艺特写', author: '研学小组', date: '2026' },
  { caption: '传承人口述访谈', author: '研学小组', date: '2026' },
  { caption: '历史资料扫描', author: '济南市档案馆', date: '1986' },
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

onMounted(() => load(Number(route.params.id)))
</script>

<template>
  <!-- 稳定单根：路由级 <Transition> 挂在组件根节点上，若根节点随异步数据
       在骨架 / 正文 / 空态之间替换，enter 的 transitionend 监听会随旧节点销毁，
       新节点永久停在 fade-enter-from(opacity:0)，表现为整页空白 -->
  <div class="detail-page">
    <!-- 72vh 骨架占位：贴近详情页真实内容高度，压低数据到达后的 CLS -->
    <LoadingBlock v-if="loading" text="正在展开条目长卷…" min-height="72vh" />
    <div v-else-if="entry" class="detail">
      <!-- ============ 题头 Hero ============ -->
      <section class="detail-hero">
        <CategoryCover :category-key="entry.categoryKey" height="100%" :show-glyph="false" class="detail-hero__bg" />
        <div class="detail-hero__veil" />
        <div class="container detail-hero__inner">
          <nav class="detail-breadcrumb">
            <RouterLink to="/">首页</RouterLink><span>›</span>
            <RouterLink to="/entries">文化条目</RouterLink><span>›</span>
            <RouterLink :to="`/entries?categoryKey=${entry.categoryKey}`">{{ entry.categoryLabel }}</RouterLink><span>›</span>
            <em>{{ entry.title }}</em>
          </nav>
          <div class="detail-hero__grid">
            <div class="detail-hero__main">
              <h1 class="brush-title detail-hero__title">
                <template v-for="(part, i) in titleParts" :key="i">
                  <span v-if="part === '·'" class="detail-hero__dot" aria-hidden="true">·</span>
                  <template v-else>{{ part }}</template>
                </template>
                <span class="detail-hero__seal">民俗</span>
              </h1>
              <p class="detail-hero__sub">{{ entry.tags.join(' · ') }}</p>
              <p class="detail-hero__desc">{{ entry.summary }}</p>
              <div class="detail-hero__tags">
                <InkTag v-for="t in entry.tags" :key="t" size="md" round :type="visualOf(entry.categoryKey).tagType">{{ t }}</InkTag>
                <InkTag size="md" round type="neutral">{{ entry.regionName }}</InkTag>
              </div>
              <div class="detail-hero__meta">
                <span class="meta-item">
                  <span class="meta-item__avatar">{{ (entry.authorName ?? '拾').charAt(0) }}</span>
                  贡献者 <strong>{{ entry.authorName ?? '齐鲁拾遗研学社' }}</strong>
                  <template v-if="entry.school"> · {{ entry.school }}</template>
                </span>
                <span class="meta-item">
                  <InkIcon name="doc" :size="16" /> 来源文档 <strong>{{ entry.sourceDoc ?? '田野调查记录' }}</strong>
                </span>
                <span class="meta-item">
                  <InkIcon name="check" :size="16" /> 状态 <strong>{{ entry.status === 'featured' ? '精选策展' : '已发布' }}</strong>
                  · {{ entry.updatedAt.slice(0, 10) }}
                </span>
              </div>
            </div>
            <div class="detail-hero__actions">
              <button class="hero-action" :class="{ 'is-active': favored }" @click="favorite">
                <InkIcon name="heart" :size="17" /> 收藏 {{ entry.favoriteCount }}
              </button>
              <button class="hero-action" @click="share"><InkIcon name="refresh" :size="16" /> 分享</button>
              <button class="hero-action hero-action--primary" @click="claim">
                <InkIcon name="edit" :size="16" /> 续写认领
              </button>
            </div>
          </div>
        </div>
      </section>

      <section class="container detail-body">
        <InkTabs :model-value="tab" :tabs="tabItems" class="detail-body__tabs" @change="(k) => (tab = k)" />

        <!-- ============ 左：主内容 ============ -->
        <div class="detail-body__grid">
          <main class="detail-main">
            <!-- Tab：条目详情 -->
            <template v-if="tab === 'detail'">
              <section class="detail-card card">
                <h2 class="detail-card__title"><InkIcon name="doc" :size="19" /> 条目简介</h2>
                <div class="detail-card__layout">
                  <p v-for="(p, i) in paragraphs.slice(0, 1)" :key="i" class="detail-card__para">{{ p }}</p>
                  <blockquote class="detail-quote">
                    <p class="song-text">{{ folkQuote }}</p>
                    <footer>—— {{ entry.regionName }}民谚</footer>
                  </blockquote>
                </div>
              </section>

              <section class="detail-card card">
                <h2 class="detail-card__title"><InkIcon name="layers" :size="19" /> 田野记录</h2>
                <div class="detail-card__layout">
                  <div>
                    <p v-for="(p, i) in paragraphs" :key="i" class="detail-card__para">
                      <span v-if="i === 0" class="detail-card__date">{{ entry.updatedAt.slice(0, 7) }} · </span>{{ p }}
                    </p>
                  </div>
                  <InkButton variant="outline" @click="tab = 'discuss'">
                    查看完整田野记录 <InkIcon name="arrowRight" :size="15" />
                  </InkButton>
                </div>
              </section>

              <section class="detail-card card">
                <h2 class="detail-card__title">
                  <InkIcon name="image" :size="19" /> 图片 / 音视频资料
                  <RouterLink to="/entries" class="detail-card__more">查看全部（24）<InkIcon name="arrowRight" :size="13" /></RouterLink>
                </h2>
                <div class="media-wall">
                  <div v-for="(m, i) in entry.mediaList.length ? entry.mediaList : mediaPlaceholders" :key="i" class="media-wall__item">
                    <!-- 真实媒体（docx 嵌入图 / Seedream 封面 / 学生投稿图）直接渲染，占位数据才回落分类封面 -->
                    <img
                      v-if="'url' in m && m.url"
                      :src="m.url"
                      :alt="m.caption ?? '田野资料'"
                      class="media-wall__img"
                      loading="lazy"
                    />
                    <CategoryCover v-else :category-key="entry.categoryKey" height="128px" :show-glyph="false">
                      <span class="media-wall__glyph"><InkIcon name="image" :size="26" /></span>
                    </CategoryCover>
                    <p class="media-wall__caption">{{ m.caption ?? mediaPlaceholders[i]?.caption ?? '田野资料' }}</p>
                    <!-- 作者 / 年份仅占位样例数据自带；真实媒体（EntryMedia）无此元数据，不得借用占位文案 -->
                    <p v-if="'author' in m" class="media-wall__meta">{{ m.author }} · {{ m.date }}</p>
                  </div>
                  <div class="media-wall__upload">
                    <InkIcon name="image" :size="28" />
                    <p>上传更多资料</p>
                    <span>支持图片 / 视频 / 音频</span>
                  </div>
                </div>
              </section>

              <div class="detail-two">
                <section class="detail-card card detail-two__ai">
                  <h2 class="detail-card__title"><InkIcon name="spark" :size="19" /> AI 摘要</h2>
                  <p class="detail-card__para detail-two__ai-text">{{ aiSummary }}</p>
                  <RouterLink to="/ai"><InkButton variant="jade" size="sm">查看 AI 深度解读 <InkIcon name="arrowRight" :size="14" /></InkButton></RouterLink>
                </section>

                <section class="detail-card card detail-two__map">
                  <h2 class="detail-card__title"><InkIcon name="map" :size="19" /> 相关地图位置</h2>
                  <EntryMiniMap :adcode="entry.adcode" :location="entry.location" :title="entry.title" :height="230" />
                  <div class="mini-address">
                    <InkIcon name="mapPin" :size="18" />
                    <div>
                      <strong>{{ entry.title }}所在地</strong>
                      <p>山东省{{ entry.regionName }}（WGS-84 坐标 {{ entry.location[0].toFixed(2) }}, {{ entry.location[1].toFixed(2) }}）</p>
                    </div>
                    <RouterLink :to="`/map`" class="mini-address__link">在地图中打开 <InkIcon name="arrowRight" :size="13" /></RouterLink>
                  </div>
                </section>
              </div>

              <!-- 移动端知识图谱（PC 版在右栏） -->
              <section class="detail-card card detail-card--mobile-kg">
                <h2 class="detail-card__title"><InkIcon name="share" :size="19" /> 相关知识图谱</h2>
                <KnowledgeGraph :center="entry.title" :nodes="graphNodes" />
              </section>

              <section class="detail-card card">
                <h2 class="detail-card__title">
                  <InkIcon name="chat" :size="19" /> 评论与续写记录（{{ comments.length }}）
                  <InkButton size="sm" variant="primary" @click="tab = 'discuss'">
                    <InkIcon name="edit" :size="14" /> 我也来续写
                  </InkButton>
                </h2>
                <ul class="comment-list">
                  <li v-for="c in comments.slice(0, 3)" :key="c.id" class="comment-item">
                    <span class="comment-item__avatar">{{ c.author.charAt(0) }}</span>
                    <div class="comment-item__body">
                      <p class="comment-item__head">
                        <strong>{{ c.author }}</strong>
                        <em>{{ c.role }}</em>
                        <span>{{ c.date }}</span>
                      </p>
                      <p class="comment-item__content">{{ c.content }}</p>
                      <p class="comment-item__foot">
                        <span><InkIcon name="heart" :size="13" /> {{ c.likes }}</span>
                        <span>回复</span>
                      </p>
                    </div>
                  </li>
                </ul>
              </section>
            </template>

            <!-- Tab：相关地图 -->
            <template v-else-if="tab === 'map'">
              <section class="detail-card card">
                <h2 class="detail-card__title"><InkIcon name="map" :size="19" /> {{ entry.regionName }}文化点位</h2>
                <EntryMiniMap :adcode="entry.adcode" :location="entry.location" :title="entry.title" :height="420" />
                <div class="mini-address">
                  <InkIcon name="mapPin" :size="18" />
                  <div>
                    <strong>{{ entry.title }}</strong>
                    <p>山东省{{ entry.regionName }} · 定位精度：{{ { point: '精确点', town: '乡镇', district: '区县', city: '地市' }[entry.geoPrecision] }}</p>
                  </div>
                  <RouterLink to="/map" class="mini-address__link">进入全屏地图 <InkIcon name="arrowRight" :size="13" /></RouterLink>
                </div>
              </section>
              <section class="detail-card card">
                <h2 class="detail-card__title"><InkIcon name="location" :size="19" /> 附近的文化条目</h2>
                <EmptyState v-if="!nearby.length" text="该区域暂未收录其他条目" hint="去地图上点亮更多齐鲁文化点位" />
                <div v-else class="nearby-grid">
                  <RouterLink v-for="n in nearby" :key="n.id" :to="`/entries/${n.id}`" class="nearby-item card hover-lift">
                    <CategoryCover :category-key="n.categoryKey" height="96px" :show-glyph="false">
                      <span class="nearby-item__glyph brush-title">{{ n.categoryLabel.charAt(0) }}</span>
                    </CategoryCover>
                    <p class="nearby-item__title">{{ n.title }}</p>
                    <p class="nearby-item__region">{{ n.regionName }} · {{ n.categoryLabel }}</p>
                  </RouterLink>
                </div>
              </section>
            </template>

            <!-- Tab：讨论与续写 -->
            <template v-else>
              <section class="detail-card card">
                <h2 class="detail-card__title"><InkIcon name="edit" :size="19" /> 我也来续写</h2>
                <InkInput v-model="commentText" type="textarea" :rows="4" placeholder="记录你知道的故事、口述资料或调研发现…（登录后发布，即时展示）" />
                <div class="discuss-submit">
                  <p class="discuss-submit__hint">续写内容经教师审核后将展示在条目讨论区</p>
                  <InkButton :disabled="submitting" @click="submitComment">
                    <InkIcon name="send" :size="15" /> {{ submitting ? '提交中…' : '发布续写' }}
                  </InkButton>
                </div>
              </section>
              <section class="detail-card card">
                <h2 class="detail-card__title"><InkIcon name="chat" :size="19" /> 讨论与续写记录（{{ comments.length }}）</h2>
                <ul class="comment-list">
                  <li v-for="c in comments" :key="c.id" class="comment-item">
                    <span class="comment-item__avatar">{{ c.author.charAt(0) }}</span>
                    <div class="comment-item__body">
                      <p class="comment-item__head">
                        <strong>{{ c.author }}</strong>
                        <em>{{ c.role }}</em>
                        <span>{{ c.date }}</span>
                      </p>
                      <p class="comment-item__content">{{ c.content }}</p>
                      <p class="comment-item__foot">
                        <span><InkIcon name="heart" :size="13" /> {{ c.likes }}</span>
                        <span>回复</span>
                      </p>
                    </div>
                  </li>
                </ul>
              </section>
            </template>
          </main>

          <!-- ============ 右栏 ============ -->
          <aside class="detail-rail">
            <section class="detail-card card">
              <h2 class="detail-card__title detail-card__title--sm">
                <InkIcon name="quote" :size="17" /> 引用信息
                <button class="rail-copy" @click="copyText(gb, 'GB/T 7714 引用')">复制</button>
              </h2>
              <div class="citation">
                <p class="citation__label">条目标题</p>
                <p class="citation__text">{{ entry.title }}</p>
                <p class="citation__label">标准引用格式（GB/T 7714）</p>
                <p class="citation__text citation__text--code">{{ gb }}</p>
                <p class="citation__label">APA 格式</p>
                <p class="citation__text citation__text--code">{{ apa }}</p>
              </div>
            </section>

            <section v-if="review" class="detail-card card">
              <h2 class="detail-card__title detail-card__title--sm"><InkIcon name="school" :size="17" /> 教师策展评语</h2>
              <div class="review">
                <p class="review__head">
                  <span class="review__avatar">{{ review.teacherName.charAt(0) }}</span>
                  <span>
                    <strong>{{ review.teacherName }}</strong>
                    <em>{{ review.school }}</em>
                  </span>
                  <span class="review__date">{{ review.date }}</span>
                </p>
                <p class="review__content">{{ review.content }}</p>
              </div>
            </section>

            <section class="detail-card card detail-rail__kg">
              <h2 class="detail-card__title detail-card__title--sm">
                <InkIcon name="share" :size="17" /> 相关知识图谱
                <button class="rail-copy" @click="common.showToast('大图模式将在阶段 6 提供', 'info')">查看大图</button>
              </h2>
              <KnowledgeGraph :center="entry.title" :nodes="graphNodes" />
            </section>

            <section class="detail-card card">
              <h2 class="detail-card__title detail-card__title--sm">
                <InkIcon name="star" :size="17" /> 相关条目推荐
                <button class="rail-copy" @click="shuffleRecommend">换一换</button>
              </h2>
              <div class="recommend">
                <RouterLink v-for="r in railRecommend" :key="r.id" :to="`/entries/${r.id}`" class="recommend__item">
                  <CategoryCover :category-key="r.categoryKey" height="64px" :show-glyph="false">
                    <span class="recommend__glyph brush-title">{{ r.categoryLabel.charAt(0) }}</span>
                  </CategoryCover>
                  <span class="recommend__text">
                    <strong>{{ r.title }}</strong>
                    <em>{{ r.regionName }} · {{ r.categoryLabel }}</em>
                  </span>
                </RouterLink>
              </div>
            </section>
          </aside>
        </div>
      </section>
    </div>
    <EmptyState v-else text="条目不存在或已下线" hint="回到条目列表浏览更多齐鲁文化内容">
      <template #action><RouterLink to="/entries"><InkButton variant="outline">返回文化条目</InkButton></RouterLink></template>
    </EmptyState>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

// ---------- Hero ----------
.detail-hero {
  position: relative;
  overflow: hidden;

  &__bg {
    position: absolute;
    inset: 0;
    opacity: 0.9;
  }

  &__veil {
    position: absolute;
    inset: 0;
    background: linear-gradient(100deg, rgba(16, 42, 61, 0.88) 0%, rgba(22, 56, 80, 0.72) 48%, rgba(31, 85, 122, 0.55) 100%);
  }

  &__inner {
    position: relative;
    z-index: 1;
    padding-top: $sp-6;
    padding-bottom: $sp-10;
  }

  &__grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: $sp-6;
    align-items: end;
  }

  &__title {
    font-size: $fs-4xl;
    color: #fff;
    display: inline-flex;
    align-items: flex-start;
    gap: $sp-3;
    margin-bottom: $sp-2;
  }

  &__seal {
    margin-top: 8px;
    padding: 3px 6px;
    font-size: $fs-xs;
    font-family: $font-sans;
    color: #fff;
    background: $color-cinnabar-500;
    border-radius: 4px;
    transform: rotate(-4deg);
  }

  // 间隔号单独走 sans：毛笔字体缺 U+00B7 时退化为满 em 黑盒
  &__dot {
    align-self: center;
    font-family: $font-sans;
    font-size: 0.46em;
    font-weight: 400;
    margin: 0 0.12em;
  }

  &__sub {
    font-family: $font-song;
    font-size: $fs-lg;
    color: $color-paper-200;
    letter-spacing: 0.1em;
    margin-bottom: $sp-3;
  }

  &__desc {
    max-width: 720px;
    font-size: $fs-base;
    line-height: 1.8;
    color: rgba(255, 254, 251, 0.88);
    margin-bottom: $sp-4;
  }

  &__tags {
    display: flex;
    flex-wrap: wrap;
    gap: $sp-2;
    margin-bottom: $sp-5;
  }

  &__meta {
    display: flex;
    flex-wrap: wrap;
    gap: $sp-6;
    font-size: $fs-sm;
    color: rgba(255, 254, 251, 0.82);
  }
}

.detail-breadcrumb {
  display: flex;
  align-items: center;
  gap: $sp-2;
  margin-bottom: $sp-5;
  font-size: $fs-sm;
  color: rgba(255, 254, 251, 0.75);

  a {
    color: rgba(255, 254, 251, 0.9);
    &:hover {
      text-decoration: underline;
    }
  }
  em {
    font-style: normal;
    color: #fff;
  }
}

.meta-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;

  strong {
    color: #fff;
  }

  &__avatar {
    width: 28px;
    height: 28px;
    border-radius: 50%;
    @include flex-center;
    font-size: $fs-xs;
    color: $color-primary-800;
    background: $color-paper-100;
  }
}

.hero-action {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 11px 20px;
  border-radius: $radius-pill;
  font-size: $fs-sm;
  font-weight: 600;
  color: $color-primary-700;
  background: rgba(255, 254, 251, 0.94);
  transition: all $transition-base;
  white-space: nowrap;

  &:hover {
    transform: translateY(-1px);
    box-shadow: $shadow-base;
  }
  &.is-active {
    color: $color-cinnabar-700;
    background: $color-cinnabar-50;
  }
  &--primary {
    color: #fff;
    background: linear-gradient(135deg, $color-primary-500, $color-primary-700);
  }
}

.detail-hero__actions {
  display: flex;
  flex-direction: column;
  gap: $sp-3;
  min-width: 168px;
}

// ---------- 主体 ----------
.detail-body {
  padding-top: $sp-6;
  padding-bottom: $sp-12;

  &__tabs {
    margin-bottom: $sp-5;
  }

  &__grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 340px;
    gap: $sp-5;
    align-items: start;
  }
}

.detail-main {
  display: flex;
  flex-direction: column;
  gap: $sp-5;
  min-width: 0;
}

.detail-card {
  padding: $sp-6;

  &__title {
    display: flex;
    align-items: center;
    gap: $sp-2;
    font-size: $fs-lg;
    font-weight: 600;
    color: $color-ink-900;
    margin-bottom: $sp-4;

    &--sm {
      font-size: $fs-md;
    }
  }

  &__more {
    margin-left: auto;
    display: inline-flex;
    align-items: center;
    gap: 2px;
    font-size: $fs-sm;
    font-weight: 400;
    color: $color-primary-600;
  }

  &__layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 280px;
    gap: $sp-5;
    align-items: start;
  }

  &__para {
    font-size: $fs-base;
    line-height: 1.9;
    color: $color-ink-700;
    margin-bottom: $sp-3;
  }

  &__date {
    color: $color-primary-600;
    font-weight: 600;
  }

  &--mobile-kg {
    display: none;
  }
}

.detail-quote {
  padding: $sp-5;
  border-radius: $radius-base;
  background:
    radial-gradient(200px 100px at 90% 10%, rgba(125, 170, 200, 0.15), transparent),
    $color-paper-100;
  border: 1px solid $color-paper-300;

  p {
    font-size: $fs-lg;
    color: $color-ink-800;
    line-height: 1.8;
    text-align: center;
  }
  footer {
    margin-top: $sp-3;
    text-align: right;
    font-size: $fs-sm;
    color: $color-ink-500;
  }
}

// ---------- 素材墙 ----------
.media-wall {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: $sp-3;

  &__item {
    min-width: 0;
  }

  &__img {
    display: block;
    width: 100%;
    height: 128px;
    object-fit: cover;
    border-radius: $radius-base;
  }

  &__glyph {
    color: rgba(255, 254, 251, 0.85);
  }

  &__caption {
    margin-top: $sp-2;
    font-size: $fs-sm;
    color: $color-ink-800;
    @include ellipsis;
  }

  &__meta {
    font-size: $fs-xs;
    color: $color-ink-400;
    @include ellipsis;
  }

  &__upload {
    border: 1.5px dashed $color-primary-300;
    border-radius: $radius-base;
    @include flex-center;
    flex-direction: column;
    gap: 6px;
    color: $color-primary-500;
    min-height: 128px;
    background: $color-primary-50;

    p {
      font-size: $fs-sm;
      font-weight: 600;
    }
    span {
      font-size: 11px;
      color: $color-ink-400;
    }
  }
}

// ---------- AI + 地图双栏 ----------
.detail-two {
  display: grid;
  grid-template-columns: 1fr 1.2fr;
  gap: $sp-5;

  &__ai-text {
    @include ellipsis-multi(5);
  }
}

.mini-address {
  display: flex;
  gap: $sp-3;
  margin-top: $sp-3;
  padding: $sp-3;
  border-radius: $radius-base;
  background: $color-paper-100;
  color: $color-primary-600;

  strong {
    display: block;
    font-size: $fs-sm;
    color: $color-ink-900;
  }
  p {
    font-size: $fs-xs;
    color: $color-ink-500;
    margin-top: 2px;
  }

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

// ---------- 评论 ----------
.comment-list {
  display: flex;
  flex-direction: column;
  gap: $sp-5;
}

.comment-item {
  display: flex;
  gap: $sp-3;

  &__avatar {
    flex-shrink: 0;
    width: 36px;
    height: 36px;
    border-radius: 50%;
    @include flex-center;
    color: #fff;
    font-size: $fs-sm;
    background: linear-gradient(135deg, $color-primary-400, $color-primary-600);
  }

  &__head {
    display: flex;
    align-items: baseline;
    gap: $sp-2;
    margin-bottom: 4px;

    strong {
      font-size: $fs-sm;
      color: $color-ink-900;
    }
    em {
      font-style: normal;
      font-size: $fs-xs;
      color: $color-jade-700;
      background: $color-jade-50;
      padding: 1px 8px;
      border-radius: $radius-pill;
    }
    span {
      font-size: $fs-xs;
      color: $color-ink-400;
    }
  }

  &__content {
    font-size: $fs-sm;
    line-height: 1.8;
    color: $color-ink-700;
  }

  &__foot {
    display: flex;
    gap: $sp-5;
    margin-top: 6px;
    font-size: $fs-xs;
    color: $color-ink-400;

    span {
      display: inline-flex;
      align-items: center;
      gap: 3px;
      cursor: pointer;
      &:hover {
        color: $color-cinnabar-600;
      }
    }
  }
}

.discuss-submit {
  @include flex-between;
  gap: $sp-3;
  margin-top: $sp-4;

  &__hint {
    font-size: $fs-xs;
    color: $color-ink-400;
  }
}

// ---------- 附近 ----------
.nearby-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: $sp-4;
}

.nearby-item {
  padding: 0;
  overflow: hidden;

  &__glyph {
    font-size: 26px;
    color: rgba(255, 254, 251, 0.9);
  }
  &__title {
    padding: $sp-2 $sp-3 0;
    font-size: $fs-sm;
    font-weight: 600;
    color: $color-ink-900;
    @include ellipsis;
  }
  &__region {
    padding: 2px $sp-3 $sp-3;
    font-size: $fs-xs;
    color: $color-ink-400;
  }
}

// ---------- 右栏 ----------
.detail-rail {
  display: flex;
  flex-direction: column;
  gap: $sp-5;
  position: sticky;
  top: calc(#{$header-height} + #{$sp-4});
}

.rail-copy {
  margin-left: auto;
  font-size: $fs-xs;
  color: $color-primary-600;
  padding: 3px 10px;
  border-radius: $radius-pill;
  background: $color-primary-50;
  &:hover {
    background: $color-primary-100;
  }
}

.citation {
  &__label {
    font-size: $fs-xs;
    color: $color-ink-400;
    margin: $sp-3 0 4px;
    &:first-child {
      margin-top: 0;
    }
  }
  &__text {
    font-size: $fs-sm;
    color: $color-ink-800;
    line-height: 1.7;
    &--code {
      font-family: $font-song;
      font-size: $fs-xs;
      background: $color-paper-100;
      padding: $sp-2;
      border-radius: $radius-sm;
      word-break: break-all;
    }
  }
}

.review__head {
  display: flex;
  align-items: center;
  gap: $sp-2;
  margin-bottom: $sp-3;

  strong {
    display: block;
    font-size: $fs-sm;
    color: $color-ink-900;
  }
  em {
    font-style: normal;
    font-size: $fs-xs;
    color: $color-ink-500;
  }
  &__avatar {
    width: 38px;
    height: 38px;
    border-radius: 50%;
    @include flex-center;
    color: #fff;
    background: linear-gradient(135deg, $color-jade-400, $color-jade-600);
  }
  &__date {
    margin-left: auto;
    font-size: $fs-xs;
    color: $color-ink-400;
  }
}

.review__content {
  font-size: $fs-sm;
  line-height: 1.8;
  color: $color-ink-700;
}

.recommend {
  display: flex;
  flex-direction: column;
  gap: $sp-3;

  &__item {
    display: flex;
    gap: $sp-3;
    align-items: center;

    .CategoryCover {
      width: 84px;
      min-width: 84px;
      border-radius: $radius-base;
      overflow: hidden;
    }
  }

  &__glyph {
    font-size: 22px;
    color: rgba(255, 254, 251, 0.9);
  }

  &__text {
    min-width: 0;
    strong {
      display: block;
      font-size: $fs-sm;
      color: $color-ink-800;
      @include ellipsis;
    }
    em {
      font-style: normal;
      font-size: $fs-xs;
      color: $color-ink-400;
    }
  }
}

// ---------- 响应式 ----------
@include respond-to(lg) {
  .detail-body__grid {
    grid-template-columns: 1fr;
  }
  .detail-rail {
    position: static;
  }
  .detail-rail__kg {
    display: none;
  }
  .detail-card--mobile-kg {
    display: block;
  }
  .detail-card__layout {
    grid-template-columns: 1fr;
  }
  .detail-two {
    grid-template-columns: 1fr;
  }
  .media-wall {
    grid-template-columns: repeat(3, 1fr);
  }
}

@include respond-to(md) {
  .detail-hero__grid {
    grid-template-columns: 1fr;
  }
  .detail-hero__actions {
    flex-direction: row;
    min-width: 0;
    flex-wrap: wrap;
  }
  .detail-hero__title {
    font-size: $fs-3xl;
  }
  .detail-hero__meta {
    flex-direction: column;
    gap: $sp-2;
  }
  .media-wall {
    display: flex;
    overflow-x: auto;
    @include slim-scroll;
    .media-wall__item,
    .media-wall__upload {
      flex: 0 0 150px;
    }
  }
  .nearby-grid {
    grid-template-columns: 1fr 1fr;
  }
}
</style>
