<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import PageHero from '@/components/ink/PageHero.vue'
import InkButton from '@/components/ink/InkButton.vue'
import InkLoadMore from '@/components/ink/InkLoadMore.vue'
import WorksIcon from '@/components/works/WorksIcon.vue'
import WorkCard from '@/components/common/WorkCard.vue'
import WorkCardSkeleton from '@/components/common/WorkCardSkeleton.vue'
import InkSkeleton from '@/components/ink/InkSkeleton.vue'
import InkMap from '@/components/maps/InkMap/InkMap.vue'
import GrowthLineChart from '@/components/charts/GrowthLineChart.vue'
import SourceDonut from '@/components/charts/SourceDonut.vue'
import RelationNetworkChart from '@/components/charts/RelationNetworkChart.vue'
import { getWorksStats, listWorks, type WorkTypeFilter } from '@/api/work'
import { getCourseSource, getGrowthCurve, getRelationNetwork } from '@/api/stats'
import { getRegionStats, type RegionStat } from '@/api/region'
import { listEntries } from '@/api/entry'
import { useCommonStore } from '@/stores/common'
import { useAuthStore } from '@/stores/auth'
import type { ChartSlice, GrowthCurve, PlatformStat, RelationNetwork, Work } from '@/types'
import type { MapMarker } from '@/components/maps/InkMap/layers/scatter'
import robotMascot from '@/assets/images/works/robot-mascot.jpeg'

const router = useRouter()
const common = useCommonStore()
const auth = useAuthStore()

const loading = ref(true)
const stats = ref<PlatformStat[]>([])
const works = ref<Work[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = 6
const typeFilter = ref<WorkTypeFilter>('all')
const loadingMore = ref(false)

const curve = ref<GrowthCurve | null>(null)
const source = ref<ChartSlice[]>([])
const network = ref<RelationNetwork | null>(null)
const regionStats = ref<RegionStat[]>([])
const markers = ref<MapMarker[]>([])

const filterChips: { key: WorkTypeFilter; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'image_text', label: '图文' },
  { key: 'video', label: '视频' },
  { key: 'audio', label: '音频' },
  { key: 'interactive', label: '交互作品' },
]

// 六指标图标对齐原型 WORKS_STATS（cap/doc/eye/star/copy/users）
const statIcons: Record<string, string> = {
  students: 'cap',
  works: 'doc',
  views: 'eye',
  favorites: 'star',
  citations: 'copy',
  coop: 'users',
}

const hasMore = computed(() => works.value.length < total.value)
const sourceTotal = computed(() => source.value.reduce((sum, s) => sum + s.value, 0))

onMounted(async () => {
  try {
    const [statResp, workPage, curveResp, sourceResp, networkResp, statsResp, entryPage] =
      await Promise.all([
        getWorksStats(),
        listWorks({ page: 1, pageSize }),
        getGrowthCurve(),
        getCourseSource(),
        getRelationNetwork(),
        getRegionStats(),
        listEntries({ page: 1, pageSize: 100 }),
      ])
    stats.value = statResp
    works.value = workPage.items
    total.value = workPage.total
    curve.value = curveResp
    source.value = sourceResp
    network.value = networkResp
    regionStats.value = statsResp
    markers.value = entryPage.items.map((e) => ({
      id: e.id,
      adcode: e.adcode,
      name: e.title,
      value: e.location,
      featured: e.status === 'featured',
      regionName: e.regionName,
    }))
  } finally {
    loading.value = false
  }
})

async function pickType(key: WorkTypeFilter) {
  typeFilter.value = key
  page.value = 1
  loading.value = true
  try {
    const resp = await listWorks({
      page: 1,
      pageSize,
      ...(key === 'all' ? {} : { workType: key }),
    })
    works.value = resp.items
    total.value = resp.total
  } finally {
    loading.value = false
  }
}

async function loadMore() {
  if (loadingMore.value || !hasMore.value) return
  loadingMore.value = true
  page.value += 1
  try {
    const resp = await listWorks({
      page: page.value,
      pageSize,
      ...(typeFilter.value === 'all' ? {} : { workType: typeFilter.value }),
    })
    works.value.push(...resp.items)
  } finally {
    loadingMore.value = false
  }
}

function publish() {
  if (!auth.isLoggedIn) {
    common.showToast('请先登录后再发布作品', 'info')
    router.push({ path: '/login', query: { redirect: '/works' } })
    return
  }
  router.push('/submit')
}
</script>

<template>
  <div class="works-page">
    <!-- 桌面：品牌大 Hero“齐鲁拾遗”；移动：毛笔命名 Hero“学生成果”（显隐由下方媒体查询控制） -->
    <div class="hero-desktop">
      <PageHero
        title="齐鲁拾遗"
        subtitle="让民间的声音，被看见 · 让齐鲁的故事，被续写"
        sub="人工智能 + 在地化 + 共建式 · 齐鲁乡土活态文化数字中枢"
        seal="拾遗"
      />
    </div>
    <div class="hero-mobile">
      <PageHero
        title="学生成果"
        subtitle="从课堂走向乡土，从学习走向创造"
        sub="青春的笔，也能书写家乡的故事"
        seal="拾遗"
      />
    </div>

    <!-- 桌面页头：面包屑 + 校门图标大标题 + 副标描述 + 毛笔引言 + 发布钮（移动隐藏） -->
    <section class="page-head works-head" aria-label="学生成果页头">
      <div class="page-head__inner">
        <nav class="breadcrumb" aria-label="面包屑">
          <RouterLink to="/">首页</RouterLink>
          <span class="sep">&gt;</span>
          <span aria-current="page">学生成果</span>
        </nav>
        <div class="works-head__row">
          <h1 class="works-head__title">
            <span class="works-head__icon"><WorksIcon name="gate" :size="28" /></span>
            学生成果
          </h1>
          <div class="works-head__text">
            <p class="works-head__slogan">从课堂走向乡土，从学习走向创造</p>
            <p class="works-head__desc">
              在这里，学生不只是知识的接收者，更是齐鲁文化的记录者、传播者与续写者。每一个作品，都是青春与土地的对话。
            </p>
          </div>
          <div class="works-head__side">
            <p class="works-head__quote">
              “ 青春的笔，也能书写家乡的故事。 ”<small>—— 齐鲁拾遗</small>
            </p>
          </div>
          <InkButton class="works-head__btn" @click="publish">
            <WorksIcon name="send" :size="18" /> 我要发布作品
          </InkButton>
        </div>
      </div>
    </section>

    <div class="container works-wrap">
      <!-- 首载整页骨架：与真实版式同构（六指标 / 三栏面板 / 作品网格 / 图表块高度） -->
      <div v-if="loading && !stats.length" class="works-page-skel" aria-hidden="true">
        <div class="works-stats">
          <div v-for="i in 6" :key="`wstat-skel-${i}`" class="stat-card stat-card--skeleton">
            <InkSkeleton width="48px" height="48px" radius="50%" />
            <span class="stat-card__txt">
              <InkSkeleton height="30px" width="62%" />
              <InkSkeleton height="22px" width="80%" />
              <InkSkeleton height="18px" width="46%" />
            </span>
          </div>
        </div>
        <div class="works-grid">
          <section class="panel">
            <div class="works-page-skel__head">
              <InkSkeleton width="32px" height="32px" radius="50%" />
              <InkSkeleton height="30px" width="34%" />
            </div>
            <InkSkeleton class="works-page-skel__sub" height="21px" width="90%" />
            <div class="works-page-skel__tabs">
              <InkSkeleton v-for="i in 5" :key="`wtab-skel-${i}`" width="88px" height="43px" radius="8px" />
            </div>
            <div class="work-grid">
              <WorkCardSkeleton v-for="i in 6" :key="`wcard-skel-${i}`" />
            </div>
          </section>
          <div class="works-col">
            <section class="panel">
              <div class="works-page-skel__head">
                <InkSkeleton width="32px" height="32px" radius="50%" />
                <InkSkeleton height="30px" width="58%" />
              </div>
              <InkSkeleton class="works-page-skel__sub" height="21px" width="84%" />
              <InkSkeleton height="350px" radius="8px" />
              <InkSkeleton class="works-page-skel__legend" height="16px" width="58%" />
            </section>
            <section class="panel">
              <div class="works-page-skel__head">
                <InkSkeleton width="32px" height="32px" radius="50%" />
                <InkSkeleton height="30px" width="48%" />
              </div>
              <InkSkeleton class="works-page-skel__sub" height="21px" width="80%" />
              <InkSkeleton height="176px" radius="8px" />
            </section>
          </div>
          <div class="works-col">
            <section class="panel">
              <div class="works-page-skel__head">
                <InkSkeleton width="32px" height="32px" radius="50%" />
                <InkSkeleton height="30px" width="46%" />
              </div>
              <InkSkeleton class="works-page-skel__sub" height="21px" width="82%" />
              <InkSkeleton height="268px" radius="8px" />
            </section>
            <section class="panel">
              <div class="works-page-skel__head">
                <InkSkeleton width="32px" height="32px" radius="50%" />
                <InkSkeleton height="30px" width="40%" />
              </div>
              <InkSkeleton class="works-page-skel__sub" height="21px" width="78%" />
              <InkSkeleton height="282px" radius="8px" />
            </section>
          </div>
        </div>
      </div>

      <template v-else>
        <!-- 六指标 -->
        <section class="works-stats ink-fade-in" aria-label="学生成果数据">
          <article v-for="s in stats" :key="s.key" class="stat-card">
            <span class="stat-card__ico"><WorksIcon :name="statIcons[s.key] ?? 'doc'" :size="24" /></span>
            <div class="stat-card__txt">
              <div class="stat-card__num">{{ s.value }}</div>
              <div class="stat-card__label">{{ s.label }}</div>
              <div class="stat-card__sub">{{ s.sub }}</div>
            </div>
          </article>
          <p v-if="!stats.length" class="work-empty works-stats__empty">暂无数据</p>
        </section>

        <!-- 发布横幅：机器人插画 + 文案 + 发布钮（仅移动显示，桌面发布入口在页头） -->
        <section class="publish-banner">
          <img class="publish-banner__bot" :src="robotMascot" alt="AI 助手吉祥物" loading="lazy" />
          <div class="publish-banner__text">
            <b>用你的视角，记录齐鲁的故事</b>
            <small>图文、视频、音频、互动作品… 让更多人看见家乡的美好</small>
          </div>
          <InkButton class="publish-banner__btn" @click="publish">
            <WorksIcon name="send" :size="16" /> 我要发布作品
          </InkButton>
        </section>

        <div class="works-grid ink-fade-in">
          <!-- 左：优秀作品展 -->
          <section class="panel works-gallery">
            <div class="panel__head">
              <span class="panel__icon"><WorksIcon name="award" :size="18" /></span>
              <h2>优秀作品展</h2>
              <RouterLink class="panel__more" to="/entries">
                查看更多 <WorksIcon name="chevronRight" :size="15" />
              </RouterLink>
            </div>
            <p class="panel__sub">来自齐鲁大地的青春视角，记录 · 发现 · 创作属于我们的文化故事。</p>
            <div class="works-tabs" role="tablist">
              <button
                v-for="chip in filterChips"
                :key="chip.key"
                type="button"
                role="tab"
                :class="{ 'is-active': typeFilter === chip.key }"
                @click="pickType(chip.key)"
              >
                {{ chip.label }}
              </button>
            </div>

            <!-- 切换类型时的网格骨架：与 WorkCard 同构，条数 = pageSize(6) -->
            <div v-if="loading" class="work-grid" aria-hidden="true">
              <WorkCardSkeleton v-for="i in 6" :key="`grid-skel-${i}`" />
            </div>
            <div v-else-if="works.length" class="work-grid ink-fade-in">
              <WorkCard v-for="work in works" :key="work.id" :work="work" />
            </div>
            <p v-else class="work-empty">该类型作品征集中，期待你的第一份投稿。</p>

            <InkLoadMore
              v-if="works.length"
              :has-more="hasMore"
              :loading="loadingMore"
              text="加载更多作品"
              :show-end="false"
              @more="loadMore"
            />
          </section>

          <!-- 中栏：覆盖地图 + 课程来源 -->
          <div class="works-col">
            <section class="panel panel--map">
              <div class="panel__head">
                <span class="panel__icon"><WorksIcon name="city" :size="18" /></span>
                <h2>作品覆盖地市地图</h2>
                <RouterLink class="panel__more" to="/map">
                  查看更多 <WorksIcon name="chevronRight" :size="15" />
                </RouterLink>
              </div>
              <p class="panel__sub">学生的足迹遍布齐鲁大地，用作品点亮每一座城市。</p>
              <div class="works-map-wrap">
                <InkMap
                  :markers="markers"
                  :region-stats="regionStats"
                  :height="350"
                  :show-decor="false"
                />
                <p class="works-map__poem" aria-hidden="true">一图见齐鲁<br />青春在记录</p>
              </div>
              <div class="map-legend-row">
                <span class="map-legend__title">作品数量（件）</span>
                <ul class="map-legend">
                  <li><i style="--s: 7px"></i>&lt; 10</li>
                  <li><i style="--s: 10px"></i>10 - 50</li>
                  <li><i style="--s: 14px"></i>50 - 100</li>
                  <li><i style="--s: 18px"></i>100 - 200</li>
                  <li><i style="--s: 23px"></i>&gt; 200</li>
                </ul>
              </div>
            </section>

            <section class="panel panel--course">
              <div class="panel__head">
                <span class="panel__icon"><WorksIcon name="course" :size="18" /></span>
                <h2>课程来源分布</h2>
                <button class="panel__more" type="button" @click="common.showToast('该板块即将上线，敬请期待', 'info')">
                  查看更多 <WorksIcon name="chevronRight" :size="15" />
                </button>
              </div>
              <p class="panel__sub">学生作品来自多元课程，覆盖通识、专业与实践。</p>
              <SourceDonut :data="source" :total="sourceTotal" />
            </section>
          </div>

          <!-- 右栏：成长曲线 + 续写关系网 -->
          <div class="works-col">
            <section class="panel panel--growth">
              <div class="panel__head">
                <span class="panel__icon"><WorksIcon name="chart" :size="18" /></span>
                <h2>学生成长曲线</h2>
                <button class="panel__more" type="button" @click="common.showToast('该板块即将上线，敬请期待', 'info')">
                  查看更多 <WorksIcon name="chevronRight" :size="15" />
                </button>
              </div>
              <p class="panel__sub">从学习到创作，看见每一位学生的成长轨迹。</p>
              <GrowthLineChart v-if="curve" :data="curve" />
              <p v-else class="work-empty panel-empty-chart panel-empty-chart--growth">暂无数据</p>
            </section>

            <section class="panel panel--network">
              <div class="panel__head">
                <span class="panel__icon"><WorksIcon name="share" :size="18" /></span>
                <h2>续写关系网</h2>
                <button class="panel__more" type="button" @click="common.showToast('该板块即将上线，敬请期待', 'info')">
                  查看更多 <WorksIcon name="chevronRight" :size="15" />
                </button>
              </div>
              <p class="panel__sub">因一个故事相遇，在续写中产生更多连接。</p>
              <RelationNetworkChart v-if="network" :data="network" />
              <p v-else class="work-empty panel-empty-chart panel-empty-chart--network">暂无数据</p>
            </section>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

/* ---------- Hero 双版本：桌面品牌 Hero / 移动命名 Hero ---------- */
.hero-mobile { display: none; }

.works-wrap { padding-top: 22px; padding-bottom: 28px; }

/* ---------- 桌面页头（面包屑 + 校门图标大标题 + 副标描述 + 引言 + 发布钮） ---------- */
.page-head {
  position: relative;
  background: rgba(255, 254, 251, 0.94);
  border-bottom: $border-light;
}
.page-head__inner {
  width: min(#{$layout-max-width}, calc(100% - 48px));
  margin-inline: auto;
  padding: 20px 0 18px;
}
.breadcrumb {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
  font-size: 13px;
  color: $color-ink-500;
  margin-bottom: 12px;

  a { color: $color-primary-600; }
  a:hover { text-decoration: underline; }
  .sep { color: $color-ink-400; }
  [aria-current] { color: $color-ink-800; font-weight: 600; }
}
.works-head__row {
  display: flex;
  align-items: center;
  gap: 24px;
}
.works-head__title {
  flex: none;
  display: flex;
  align-items: center;
  gap: 13px;
  font-family: $font-sans;
  font-size: 38px;
  font-weight: 900;
  color: $color-ink-900;
  letter-spacing: 0.05em;
  line-height: 1.1;
  white-space: nowrap;
}
.works-head__icon {
  width: 54px;
  height: 54px;
  border-radius: 14px;
  display: grid;
  place-items: center;
  color: #fff;
  background: linear-gradient(145deg, $color-primary-400, $color-primary-700);
  box-shadow: 0 8px 20px rgba(31, 85, 122, 0.28);
}
.works-head__text { flex: 1 1 auto; min-width: 0; }
.works-head__slogan {
  font-size: 19px;
  font-weight: 800;
  color: $color-ink-800;
  letter-spacing: 0.04em;
  white-space: nowrap;
}
.works-head__desc {
  margin-top: 7px;
  font-size: 12.8px;
  line-height: 1.75;
  color: $color-ink-500;
  white-space: nowrap;
}
.works-head__side { flex: none; }
.works-head__quote {
  font-family: $font-brush;
  font-size: 21px;
  color: $color-primary-700;
  letter-spacing: 0.05em;
  line-height: 1.5;
  white-space: nowrap;

  small {
    display: block;
    margin-top: 4px;
    font-family: $font-sans;
    font-size: 13px;
    font-weight: 400;
    color: $color-ink-500;
    letter-spacing: 0;
    text-align: right;
  }
}
// 复合选择器提升优先级，覆盖 InkButton 默认 md 尺寸/胶囊圆角
.works-head__row .works-head__btn {
  flex: none;
  height: 50px;
  padding: 0 24px;
  border-radius: $radius-base;
  font-size: 15.5px;
  font-weight: 700;
}

/* ---------- 六指标 ---------- */
.works-stats {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 14px;
  margin-bottom: 18px;

  &__empty {
    grid-column: 1 / -1;
    padding: 16px 0;
  }
}

// 图表面板空态：与有数据时图表高度一致（268/282px，移动端同图表断点缩小），保证三栏卡片对齐
.panel-empty-chart {
  display: flex;
  align-items: center;
  justify-content: center;

  &--growth {
    min-height: 268px;
  }

  &--network {
    min-height: 282px;
  }

  @media (max-width: 860px) {
    &--growth {
      min-height: 168px;
    }

    &--network {
      min-height: 120px;
    }
  }
}

/* ---------- 首载整页骨架：结构/尺寸对齐真实版式 ---------- */
.works-page-skel {
  &__head {
    display: flex;
    align-items: center;
    gap: 9px;
    margin-bottom: 14px;
  }
  &__sub {
    margin: -6px 0 14px;
  }
  &__tabs {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    margin-bottom: 16px;
  }
  &__legend {
    margin-top: 10px;
  }

  // 六指标骨架：文字列改为纵向排列的骨架条（30/22/18px 对齐真实行高 + 2px 间距）
  .stat-card--skeleton {
    .stat-card__txt {
      display: flex;
      flex-direction: column;
      gap: 2px;
      flex: 1;
      min-width: 0;
    }
  }
}

.stat-card {
  display: flex;
  align-items: center;
  gap: 12px;
  background: rgba(255, 254, 251, 0.95);
  border: $border-light;
  border-radius: $radius-lg;
  box-shadow: $shadow-xs;
  padding: 13px 16px;
  min-width: 0;

  &__ico {
    flex: none;
    width: 48px;
    height: 48px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    color: $color-primary-600;
    background: $color-primary-50;
  }
  &__txt { min-width: 0; }
  &__num {
    font-size: 25px;
    font-weight: 800;
    color: $color-primary-700;
    line-height: 1.2;
    white-space: nowrap;
  }
  &__label {
    margin-top: 2px;
    font-size: 14px;
    font-weight: 700;
    color: $color-ink-800;
    white-space: nowrap;
  }
  &__sub {
    margin-top: 2px;
    font-size: 11.5px;
    color: $color-ink-400;
    white-space: nowrap;
  }
}

/* ---------- 发布横幅（仅移动显示；桌面发布入口在页头） ---------- */
.publish-banner {
  display: none;
  align-items: center;
  gap: 14px;
  background: linear-gradient(120deg, $color-primary-50, rgba(255, 254, 251, 0.95));
  border: 1px solid rgba(31, 85, 122, 0.18);
  border-radius: $radius-lg;
  padding: 14px 18px;
  margin-bottom: 18px;

  &__bot {
    flex: none;
    width: 54px;
    height: 54px;
    border-radius: 50%;
    object-fit: cover;
    box-shadow: $shadow-sm;
    background: #fff;
  }
  &__text {
    flex: 1;
    min-width: 0;

    b { display: block; font-size: 16px; color: $color-ink-900; white-space: nowrap; }
    small {
      display: block;
      margin-top: 3px;
      font-size: 12px;
      color: $color-ink-500;
      @include ellipsis;
    }
  }
}
.publish-banner .publish-banner__btn {
  flex: none;
  height: 44px;
  padding: 0 22px;
  border-radius: $radius-base;
  font-size: 14px;
  white-space: nowrap;
}

/* ---------- 三栏主网格（左作品展约 47%，中/右栏各约 26%） ---------- */
.works-grid {
  display: grid;
  grid-template-columns: 1.85fr 1fr 1.05fr;
  gap: 16px;
  align-items: start;
}
.works-col {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
.panel {
  background: rgba(255, 254, 251, 0.95);
  border: $border-light;
  border-radius: $radius-lg;
  box-shadow: $shadow-sm;
  padding: 22px 24px;
  min-width: 0;
  margin: 0;
}
.panel__head {
  display: flex;
  align-items: center;
  gap: 9px;
  margin-bottom: 14px;

  h2 {
    font-size: 19px;
    font-weight: 800;
    color: $color-ink-900;
  }
  .panel__icon {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    color: #fff;
    background: linear-gradient(145deg, $color-primary-500, $color-primary-700);
    flex: none;
  }
  .panel__more {
    margin-left: auto;
    font-size: 13px;
    color: $color-primary-600;
    display: inline-flex;
    align-items: center;
    gap: 2px;

    &:hover { text-decoration: underline; }
  }
}
.panel__sub {
  margin: -6px 0 14px;
  font-size: 12.5px;
  line-height: 1.7;
  color: $color-ink-500;
}

/* ---------- 优秀作品展：实心按钮式分段 ---------- */
.works-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 16px;

  button {
    padding: 9px 22px;
    font-size: 14.5px;
    font-weight: 700;
    color: $color-ink-600;
    background: #fff;
    border: 1px solid rgba(28, 43, 51, 0.14);
    border-radius: $radius-base;
    transition: color $transition-base, background $transition-base, box-shadow $transition-base;

    &.is-active {
      color: #fff;
      background: linear-gradient(140deg, $color-primary-500, $color-primary-700);
      border-color: transparent;
      box-shadow: 0 6px 14px rgba(31, 85, 122, 0.25);
    }
  }
}
.work-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
}
.work-empty {
  padding: 34px 0;
  text-align: center;
  font-size: 13.5px;
  color: $color-ink-400;
}
/* ---------- 加载更多：统一分页条 InkLoadMore ---------- */

/* ---------- 覆盖地图 ---------- */
.works-map-wrap {
  position: relative;

  :deep(.ink-map) {
    border: none;
    border-radius: $radius-base;
  }
  // 原型图例在地图下方独立成行，隐藏组件内置的少/多渐变图例
  :deep(.ink-map__legend) { display: none; }
}
.works-map__poem {
  position: absolute;
  right: 6px;
  bottom: 26px;
  z-index: 2;
  pointer-events: none;
  font-family: $font-brush;
  font-size: 19px;
  line-height: 1.55;
  letter-spacing: 0.1em;
  color: $color-primary-700;
  opacity: 0.72;
  transform: rotate(-7deg);
  text-align: center;
  text-shadow: 0 1px 6px rgba(255, 254, 251, 0.9);
}
.map-legend-row {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 7px;
  margin-top: 6px;
}
.map-legend__title {
  font-size: 11.5px;
  font-weight: 700;
  color: $color-ink-600;
}
.map-legend {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  font-size: 11.5px;
  color: $color-ink-500;

  li {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    white-space: nowrap;
  }
  i {
    width: var(--s);
    height: var(--s);
    border-radius: 50%;
    background: $color-primary-500;
    display: inline-block;
  }
}

/* ---------- 响应式：平板 ---------- */
@media (max-width: 1280px) {
  .works-grid { grid-template-columns: 1.5fr 1fr 1.02fr; gap: 14px; }
  .stat-card {
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;

    &__ico { width: 40px; height: 40px; }
  }
  .work-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .works-map-wrap :deep(.ink-map) { height: 300px !important; }

  // 页头三组收紧，允许引言换行避免溢出
  .works-head__row { gap: 18px; }
  .works-head__title { font-size: 32px; gap: 11px; }
  .works-head__icon {
    width: 46px;
    height: 46px;
    border-radius: 12px;

    svg { width: 24px; height: 24px; }
  }
  .works-head__slogan { font-size: 17px; white-space: normal; }
  .works-head__desc { white-space: normal; }
  .works-head__quote { font-size: 19px; white-space: normal; }
  .works-head__row .works-head__btn { height: 46px; padding: 0 18px; font-size: 14.5px; }
}

/* ---------- 响应式：手机 ---------- */
@media (max-width: 860px) {
  .works-page { overflow-x: clip; }
  .works-wrap { padding-top: 14px; }

  // Hero 切到毛笔“学生成果”命名版；桌面页头隐藏，发布入口回到机器人横幅
  .hero-desktop { display: none; }
  .hero-mobile { display: block; }
  .works-head { display: none; }
  .publish-banner { display: flex; }

  // 六指标：横向卡 3×2，窄图标给文本让宽
  .works-stats { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin-bottom: 14px; }
  .stat-card {
    flex-direction: row;
    align-items: center;
    gap: 6px;
    padding: 9px 7px;

    &__ico {
      width: 30px;
      height: 30px;
      border-radius: 9px;

      svg { width: 16px; height: 16px; }
    }
    &__num { font-size: 15px; }
    &__label { margin-top: 1px; font-size: 10.5px; }
    &__sub { font-size: 8.5px; line-height: 1.35; white-space: normal; }
  }

  // 发布横幅紧凑化，按钮全文案不折行
  .publish-banner {
    gap: 8px;
    padding: 11px 10px;
    margin-bottom: 14px;
    border-radius: $radius-base;

    &__bot { width: 40px; height: 40px; }
    &__text b { font-size: 12.5px; white-space: normal; line-height: 1.35; }
    &__text small { font-size: 10px; }
  }
  .publish-banner .publish-banner__btn {
    height: 36px;
    padding: 0 11px;
    font-size: 12px;

    svg { width: 13px; height: 13px; }
  }

  // 主网格：作品展整行；地图+成长、课程+关系网两两双列
  .works-grid { grid-template-columns: 1fr 1fr; gap: 10px; }
  .works-col { display: contents; }
  .works-gallery { grid-column: 1 / -1; order: 1; }
  .panel--map { order: 2; }
  .panel--growth { order: 3; }
  .panel--course { order: 4; }
  .panel--network { order: 5; }
  .panel { padding: 12px 9px; }
  .panel__head {
    margin-bottom: 8px;
    gap: 5px;

    h2 {
      flex: 1;
      min-width: 0;
      font-size: 12.5px;
      white-space: nowrap;
      @include ellipsis;
    }
    .panel__icon {
      width: 24px;
      height: 24px;
      flex: none;

      svg { width: 13px; height: 13px; }
    }
    .panel__more {
      flex: none;
      font-size: 10px;
      white-space: nowrap;
      gap: 2px;

      svg { width: 11px; height: 11px; }
    }
  }
  // 双列窄面板：“查看更多”只保留箭头，把宽度让给标题
  .panel--map,
  .panel--growth,
  .panel--course,
  .panel--network {
    .panel__head {
      gap: 4px;

      h2 { font-size: 11.5px; }
      .panel__icon { width: 22px; height: 22px; }
    }
    .panel__more {
      font-size: 0;
      padding: 2px;

      svg { width: 13px; height: 13px; }
    }
  }
  .panel__sub {
    font-size: 10.5px;
    line-height: 1.55;
    margin: -4px 0 8px;
    @include ellipsis-multi(2);
  }

  // 作品展：原型无分段 Tab，直接大卡横滑（同屏约 3 张）
  .works-tabs { display: none; }
  .work-grid {
    display: flex;
    overflow-x: auto;
    gap: 10px;
    margin: 0 -10px;
    padding: 2px 10px 8px;
    scroll-snap-type: x mandatory;

    &::-webkit-scrollbar { display: none; }
  }
  // 移动端统一分页条收紧上边距
  :deep(.ink-load-more) { margin-top: 10px; }

  // WorkCard 移动压缩（组件本体不改，此处 :deep 覆盖）
  .work-grid :deep(.work-card) {
    flex: 0 0 31%;
    scroll-snap-align: start;
  }
  .work-grid :deep(.work-card__body) { padding: 8px 8px 9px; }
  .work-grid :deep(.work-card__title) {
    min-height: 0;
    font-size: 12px;
    line-height: 1.4;
    white-space: nowrap;
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .work-grid :deep(.work-card__badge) {
    left: 7px;
    right: auto;
    top: 7px;
    padding: 3px 8px;
    font-size: 10px;
  }
  .work-grid :deep(.work-card__desc) { display: none; }
  .work-grid :deep(.work-card__author) {
    margin-top: 7px;
    gap: 5px;

    .work-card__avatar { width: 22px; height: 22px; font-size: 10px; }
    b { font-size: 10.5px; }
    small { font-size: 9px; }
  }
  .work-grid :deep(.work-card__stats) {
    margin-top: 6px;
    padding-top: 6px;
    gap: 6px;
    justify-content: flex-start;
    font-size: 10px;

    svg { width: 12px; height: 12px; }
  }

  // 双列图表面板压缩
  .works-map-wrap :deep(.ink-map) { height: 168px !important; }
  .works-map-wrap :deep(.ink-map__toolbar) { display: none; }
  .works-map__poem { right: 2px; bottom: 12px; font-size: 12px; line-height: 1.5; }
  .map-legend-row { gap: 6px; margin-top: 4px; }
  .map-legend__title { font-size: 10px; width: 100%; }
  .map-legend {
    gap: 6px 8px;

    li { font-size: 9.5px; }
  }
}
</style>