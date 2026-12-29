<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'
import { useEntryStore } from '@/stores/entry'
import { useMapStore } from '@/stores/map'
import { useCommonStore } from '@/stores/common'
import { useSiteStore } from '@/stores/site'
import { getPlatformStats, getLatestNews } from '@/api/stats'
import { getRegionStats, getRegions, type RegionStat } from '@/api/region'
import { listEntries } from '@/api/entry'
import { listWorks } from '@/api/work'
import { categorySubtitles } from '@/constants/labels'
import { visualOf } from '@/utils/categoryVisual'
import {
  catsGridVars,
  heroImageSrc,
  sectionOrderMap,
  stripGridVars,
  visibleOrdered,
} from '@/utils/layoutView'
import heroBg from '@/assets/images/home/hero-bg.webp'
import boardBg from '@/assets/images/home/board-bg.webp'
import InkMap from '@/components/maps/InkMap/InkMap.vue'
import InkTabs, { type TabItem } from '@/components/ink/InkTabs.vue'
import InkButton from '@/components/ink/InkButton.vue'
import InkIcon from '@/components/common/InkIcon.vue'
import EntryCard from '@/components/common/EntryCard.vue'
import WorkCard from '@/components/common/WorkCard.vue'
import CategoryCover from '@/components/common/CategoryCover.vue'
import BannerCarousel from '@/components/siteops/BannerCarousel.vue'
import LoadingBlock from '@/components/ink/LoadingBlock.vue'
import EmptyState from '@/components/ink/EmptyState.vue'
import type { MapMarker } from '@/components/maps/InkMap/layers/scatter'
import type { NewsItem, PlatformStat, Region, Work } from '@/types'

const router = useRouter()
const common = useCommonStore()
const entryStore = useEntryStore()
const mapStore = useMapStore()
const { categories, list, loading } = storeToRefs(entryStore)

// ---- C5 站点装修：首页全部文案/显隐/排序/列数来自 site store，默认树与旧硬编码逐项同值 ----
const site = useSiteStore()
const layout = computed(() => site.tree)
const branding = computed(() => layout.value.branding)
const homeCfg = computed(() => layout.value.home)
const heroCfg = computed(() => branding.value.hero)
const heroBgSrc = computed(() => heroImageSrc(heroCfg.value.imageUrl, heroBg))
const stripPageSize = computed(() => homeCfg.value.strip.pageSize)
const stripTabs = computed<TabItem[]>(() =>
  visibleOrdered(homeCfg.value.strip.tabs).map((tab) => ({ key: tab.key, label: tab.label })),
)
const statusChips = computed(() => homeCfg.value.filterPanel.statusChips)
const topicChips = computed(() => homeCfg.value.filterPanel.topicChips)
const sourceChips = computed(() => homeCfg.value.filterPanel.sourceChips)
const railCfg = computed(() => homeCfg.value.rail)
const aiBannerCfg = computed(() => homeCfg.value.aiBanner)
const boardBlocks = computed(() => homeCfg.value.board.blocks)
const sectionOrder = computed(() => sectionOrderMap(homeCfg.value.sections))
const sectionVisible = computed<Record<string, boolean>>(() =>
  Object.fromEntries(homeCfg.value.sections.map((section) => [section.key, section.visible])),
)
// 根节点一次性注入网格 CSS 变量，SCSS 以 var(--x, 旧默认值) 消费，默认树渲染与改造前逐像素一致
const homeCssVars = computed(() => ({
  ...stripGridVars(homeCfg.value.strip.grid),
  ...catsGridVars(homeCfg.value.cats.grid),
}))

// ---- 地图预览数据 ----
const mapLoading = ref(true)
const regionStats = ref<RegionStat[]>([])
const markers = ref<MapMarker[]>([])
const mapLayer = ref<'map' | 'satellite'>('map')

// ---- 右栏数据 ----
const stats = ref<PlatformStat[]>([])
const news = ref<NewsItem[]>([])
const cities = ref<Region[]>([])

// ---- 条目分区 Tab（key 白名单与 switchTab 分支硬契约，label/显隐/排序走装修树）----
const homeTab = ref('featured')
const stripKind = ref<'entries' | 'works'>('entries')
const works = ref<Work[]>([])
const worksLoading = ref(false)

// ---- 左侧检索面板（topic/source 存 chip key；topic key 对齐 taxonomy.Topic）----
const cityAdcode = ref('')
const statusKey = ref('all')
const topic = ref('')
const source = ref('')
const filterTab = ref('entry')

const dotClass: Record<string, string> = {
  primary: 'dot--primary',
  cinnabar: 'dot--cinnabar',
  jade: 'dot--jade',
  ochre: 'dot--ochre',
}

const catVisual = (key: string) => visualOf(key)

onMounted(async () => {
  mapStore.reset()
  await Promise.all([
    entryStore.fetchCategories(),
    entryStore.fetchList({ page: 1, pageSize: stripPageSize.value, status: 'featured' }),
    loadMapData(),
    loadRailData(),
  ])
})

// 装修树非阻塞首载可能晚于挂载：pageSize 变化时按当前 Tab 重拉，避免首屏请求停留在默认值
watch(stripPageSize, () => {
  void switchTab(homeTab.value)
})

async function loadMapData() {
  try {
    const [statsResp, entryPage] = await Promise.all([
      getRegionStats(),
      listEntries({ page: 1, pageSize: 100 }),
    ])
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
    mapLoading.value = false
  }
}

async function loadRailData() {
  const [statResp, newsResp, regionResp] = await Promise.all([
    getPlatformStats(),
    getLatestNews(),
    getRegions(),
  ])
  stats.value = statResp
  news.value = newsResp
  cities.value = regionResp.filter((r) => r.adcode !== 370000)
}

async function switchTab(key: string) {
  homeTab.value = key
  if (key === 'works' || key === 'teacher') {
    stripKind.value = 'works'
    worksLoading.value = true
    try {
      const page = await listWorks({
        page: 1,
        pageSize: stripPageSize.value,
        ...(key === 'teacher' ? { featured: true } : {}),
      })
      works.value = page.items
    } finally {
      worksLoading.value = false
    }
    return
  }
  stripKind.value = 'entries'
  const params =
    key === 'featured'
      ? { page: 1, pageSize: stripPageSize.value, status: 'featured' as const }
      : key === 'hot'
        ? { page: 1, pageSize: stripPageSize.value, order: 'hot' as const }
        : { page: 1, pageSize: stripPageSize.value }
  await entryStore.fetchList(params)
}

function chooseLayer(layer: 'map' | 'satellite') {
  if (layer === 'satellite') {
    common.showToast('卫星图层即将上线，敬请期待', 'info')
    return
  }
  mapLayer.value = 'map'
}

function searchEntries() {
  const query: Record<string, string> = {}
  if (cityAdcode.value) query.adcode = cityAdcode.value
  if (statusKey.value !== 'all') query.status = statusKey.value
  // C5 修链：chip key 对齐 taxonomy.Topic（yellow_river/grand_canal/red），改传 topicKey；
  // 旧实现误传中文 label 作 tag，Tag 表无此名，跳转后筛选必空
  if (topic.value) query.topicKey = topic.value
  // 一期已知缺口：后端 list_entries 不接收 source 过滤，参数仅承载选中态，落地后被静默忽略
  if (source.value) query.source = source.value
  router.push({ path: '/entries', query })
}

function pickChip(group: 'status' | 'topic' | 'source', key: string) {
  if (group === 'status') statusKey.value = statusKey.value === key ? 'all' : key
  if (group === 'topic') topic.value = topic.value === key ? '' : key
  if (group === 'source') source.value = source.value === key ? '' : key
}
</script>

<template>
  <div class="home" :style="homeCssVars">
    <!-- ============ 山水舞台：Hero + 分类卡 + 看板共用连续水墨底，条带区换宣纸底 ============ -->
    <!-- 舞台内含三个可排序分区，其 flex order 取末位 board 的序号与条带区比较；分区只许 v-show 不许 v-if，保住负 margin 叠压 -->
    <div class="home-stage" :style="{ order: sectionOrder.board }">
    <!-- ============ 水墨山水 Hero（实景照片 + 文字重绘） ============ -->
    <section
      v-show="sectionVisible.hero"
      class="home-hero"
      :style="{ order: sectionOrder.hero }"
    >
      <div class="home-hero__media">
        <img class="home-hero__bg" :src="heroBgSrc" alt="" aria-hidden="true" />
        <div class="home-hero__veil" aria-hidden="true" />
        <div class="home-hero__grain" aria-hidden="true" />
      </div>
      <div class="home-hero__inner container">
        <p class="home-hero__poem">
          <template v-for="(line, pi) in heroCfg.poem" :key="pi">
            <br v-if="pi > 0" />{{ line }}
          </template>
        </p>
        <h1 class="home-hero__title brush-title">
          {{ heroCfg.title }}
          <span class="home-hero__seal">{{ heroCfg.sealText }}</span>
        </h1>
        <p class="home-hero__slogan song-text">{{ heroCfg.slogan }}</p>
        <p class="home-hero__sub">{{ heroCfg.sub }}</p>
      </div>
    </section>

    <!-- ============ C4 运营 Banner 轮播（无启用数据时组件零 DOM，不占布局） ============ -->
    <!-- order 跟随 Hero：管理员重排 Hero 后轮播仍贴在其下一位 -->
    <BannerCarousel :style="{ order: sectionOrder.hero }" />

    <!-- ============ 七大分类卡 ============ -->
    <section
      v-show="sectionVisible.cats"
      class="container home-cats"
      :style="{ order: sectionOrder.cats }"
    >
      <RouterLink
        v-for="cat in categories"
        :key="cat.key"
        :to="`/entries?categoryKey=${cat.key}`"
        class="home-cats__item card hover-lift"
      >
        <CategoryCover :category-key="cat.key" :show-glyph="false" class="home-cats__cover" height="96px" />
        <div class="home-cats__text">
          <span
            class="home-cats__icon"
            :style="{ color: catVisual(cat.key).tint.fg, background: catVisual(cat.key).tint.bg }"
          >
            <InkIcon :name="catVisual(cat.key).icon" :size="16" :stroke-width="1.9" />
          </span>
          <span class="home-cats__meta">
            <span class="home-cats__label">{{ cat.label }}</span>
            <span class="home-cats__sub">{{ categorySubtitles[cat.key] }}</span>
          </span>
        </div>
      </RouterLink>
    </section>

    <!-- ============ 三栏看板：检索 / 地图 / 数据（山水雾化底 + 磨砂浮卡） ============ -->
    <section
      v-show="sectionVisible.board"
      class="home-board"
      :style="{ order: sectionOrder.board }"
    >
      <div class="home-board__media" aria-hidden="true">
        <img class="home-board__bg" :src="boardBg" alt="" />
      </div>
      <div class="container home-board__grid">
      <!-- 左：条目检索 -->
      <aside v-show="boardBlocks.filter" class="home-filter card">
        <div class="home-filter__tabs">
          <button
            class="home-filter__tab"
            :class="{ 'is-active': filterTab === 'entry' }"
            @click="filterTab = 'entry'"
          >
            条目检索
          </button>
          <button class="home-filter__tab" :class="{ 'is-active': filterTab === 'map' }" @click="router.push('/map')">
            地图导览
          </button>
        </div>

        <div class="home-filter__group">
          <p class="home-filter__name"><InkIcon name="home" :size="15" /> 按来源</p>
          <select class="home-filter__select" disabled>
            <option>山东省</option>
          </select>
          <select v-model="cityAdcode" class="home-filter__select">
            <option value="">选择地市</option>
            <option v-for="c in cities" :key="c.adcode" :value="String(c.adcode)">{{ c.name }}</option>
          </select>
          <select class="home-filter__select" disabled>
            <option>选择区县</option>
          </select>
          <select class="home-filter__select" disabled>
            <option>选择乡镇/村</option>
          </select>
        </div>

        <div class="home-filter__group">
          <p class="home-filter__name"><InkIcon name="clock" :size="15" /> 按状态</p>
          <div class="home-filter__chips">
            <button
              v-for="s in statusChips"
              :key="s.key"
              class="mini-chip"
              :class="{ 'is-active': statusKey === s.key }"
              @click="pickChip('status', s.key)"
            >
              {{ s.label }}
            </button>
          </div>
        </div>

        <div class="home-filter__group">
          <p class="home-filter__name"><InkIcon name="tag" :size="15" /> 按专题</p>
          <div class="home-filter__chips">
            <button
              v-for="t in topicChips"
              :key="t.key"
              class="mini-chip"
              :class="{ 'is-active': topic === t.key }"
              @click="pickChip('topic', t.key)"
            >
              {{ t.label }}
            </button>
          </div>
        </div>

        <div class="home-filter__group">
          <p class="home-filter__name"><InkIcon name="users" :size="15" /> 按供稿</p>
          <div class="home-filter__chips">
            <button
              v-for="c in sourceChips"
              :key="c.key"
              class="mini-chip"
              :class="{ 'is-active': source === c.key }"
              @click="pickChip('source', c.key)"
            >
              {{ c.label }}
            </button>
          </div>
        </div>

        <InkButton block @click="searchEntries">
          <InkIcon name="search" :size="16" /> 搜索条目
        </InkButton>
      </aside>

      <!-- 中：水墨地图预览（bare 悬浮模式：无纸卡白底，地图直接浮在山水背景上） -->
      <div v-show="boardBlocks.map" class="home-map">
        <LoadingBlock v-if="mapLoading" text="正在铺陈水墨地图…" min-height="480px" />
        <template v-else>
          <InkMap bare :markers="markers" :region-stats="regionStats" :height="480" :show-decor="true" />
          <p class="home-map__poem brush-title">一图阅齐鲁<br />拾遗见山河</p>
          <div class="home-map__layers">
            <button
              class="home-map__layer"
              :class="{ 'is-active': mapLayer === 'map' }"
              @click="chooseLayer('map')"
            >
              地图
            </button>
            <button
              class="home-map__layer"
              :class="{ 'is-active': mapLayer === 'satellite' }"
              @click="chooseLayer('satellite')"
            >
              卫星
            </button>
          </div>
        </template>
      </div>

      <!-- 右：平台数据 + 最新动态 + AI 横幅 -->
      <aside v-show="boardBlocks.rail" class="home-rail">
        <div class="card home-rail__block" :style="{ order: 10 }">
          <div class="home-rail__head">
            <h2>{{ railCfg.statsTitle }}</h2>
            <span>{{ railCfg.statsSub }}</span>
          </div>
          <div class="home-stats">
            <div v-for="s in stats" :key="s.key" class="home-stat">
              <p class="home-stat__value">{{ s.value }}</p>
              <p class="home-stat__label">{{ s.label }}</p>
            </div>
          </div>
        </div>

        <div class="card home-rail__block" :style="{ order: 20 }">
          <div class="home-rail__head">
            <h2>{{ railCfg.newsTitle }}</h2>
            <RouterLink to="/about" class="home-rail__more">查看更多</RouterLink>
          </div>
          <ul class="home-news">
            <li v-for="n in news" :key="n.id">
              <span class="home-news__dot" :class="dotClass[n.dot] ?? 'dot--primary'" />
              <span class="home-news__title">{{ n.title }}</span>
              <span class="home-news__date">{{ n.date.slice(5) }}</span>
            </li>
          </ul>
        </div>

        <!-- rail 为纵向 flex：统计/动态固定 10/20，AI 横幅取分区序号*10，拖到最前时可物理上移；双显隐闸：分区开关 + 自身开关 -->
        <RouterLink
          v-show="sectionVisible.aiBanner && aiBannerCfg.visible"
          :to="aiBannerCfg.link"
          class="home-ai card hover-lift"
          :style="{ order: (sectionOrder.aiBanner ?? 4) * 10 }"
        >
          <div class="home-ai__text">
            <h2>{{ aiBannerCfg.title }}</h2>
            <p>{{ aiBannerCfg.desc }}</p>
            <span class="home-ai__btn"><InkIcon name="spark" :size="14" /> {{ aiBannerCfg.buttonText }} <InkIcon name="arrowRight" :size="13" /></span>
          </div>
          <svg class="home-ai__robot" viewBox="0 0 120 110" fill="none" aria-hidden="true">
            <ellipse cx="60" cy="102" rx="34" ry="6" fill="rgba(31,85,122,0.12)" />
            <rect x="34" y="58" width="52" height="40" rx="16" fill="#ffffff" stroke="#cddded" stroke-width="2" />
            <circle cx="48" cy="76" r="5" fill="#2f6d96" />
            <circle cx="72" cy="76" r="5" fill="#2f6d96" />
            <path d="M50 88q10 8 20 0" stroke="#7daac8" stroke-width="2.4" stroke-linecap="round" />
            <rect x="30" y="20" width="60" height="44" rx="18" fill="#fdfefb" stroke="#2f6d96" stroke-width="2.4" />
            <path d="M60 20v-8" stroke="#2f6d96" stroke-width="2.4" stroke-linecap="round" />
            <circle cx="60" cy="9" r="4" fill="#4aa694" />
            <rect x="42" y="34" width="13" height="13" rx="4" fill="#1f557a" />
            <rect x="65" y="34" width="13" height="13" rx="4" fill="#1f557a" />
            <path d="M30 66q-12 2-12 16M90 66q12 2 12 16" stroke="#cddded" stroke-width="4" stroke-linecap="round" />
          </svg>
        </RouterLink>
      </aside>
      </div>
    </section>
    </div>
    <!-- /.home-stage -->

    <!-- ============ 条目分区 ============ -->
    <section
      v-show="sectionVisible.strip"
      class="container home-strip"
      :style="{ order: sectionOrder.strip }"
    >
      <div class="home-strip__head">
        <InkTabs :model-value="homeTab" :tabs="stripTabs" @change="switchTab" />
        <RouterLink :to="stripKind === 'works' ? '/works' : '/entries'" class="home-strip__more">
          查看更多 <InkIcon name="arrowRight" :size="14" />
        </RouterLink>
      </div>

      <LoadingBlock v-if="loading || worksLoading" text="加载中…" />
      <div v-else-if="stripKind === 'entries' && list.items.length" class="home-strip__grid">
        <EntryCard v-for="entry in list.items" :key="entry.id" :entry="entry" variant="home" />
      </div>
      <div v-else-if="stripKind === 'works' && works.length" class="home-strip__grid">
        <WorkCard v-for="work in works" :key="work.id" :work="work" />
      </div>
      <EmptyState
        v-else
        :text="stripKind === 'works' ? '暂无学生佳作' : '暂无精选条目'"
        hint="切换上方标签或稍后再来看看"
      />
    </section>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

// 与素材提取脚本 MIST 常量同源：山水舞台的统一雾色，保证 hero/分类卡缝隙/看板三处无接缝
$mist: #ecf3f8;

// C5：根与舞台改为纵向 flex 容器，分区排序经内联 order 生效（flex 项不发生 margin 折叠，
// 但现有相邻边距本就无折叠依赖，负 margin 叠压关系逐像素保留，默认树 order 即 DOM 序）
.home {
  display: flex;
  flex-direction: column;
}

// ---------- 山水舞台（Hero + 分类 + 看板连续水墨底） ----------
.home-stage {
  position: relative;
  background: $mist;
  display: flex;
  flex-direction: column;
}

// ---------- Hero ----------
.home-hero {
  position: relative;
  // 上提一个头部高度，让透明导航直接叠在山水照片上
  margin-top: -#{$header-height};
  overflow: hidden;

  &__media {
    position: absolute;
    inset: 0;
  }

  &__bg {
    width: 100%;
    height: 100%;
    object-fit: cover;
    // Seedream 母版上半部天空留白较多，取景偏下保住古建屋顶/云海/海面亭阁
    object-position: center 38%;
  }

  // 底部渐隐入舞台统一雾色（非宣纸暖色），与看板山水顶缘同色衔接
  &__veil {
    position: absolute;
    inset: 0;
    background:
      linear-gradient(180deg, rgba(253, 251, 245, 0.12) 0%, rgba(253, 251, 245, 0) 30%, rgba(236, 243, 248, 0) 62%, $mist 96%),
      radial-gradient(900px 300px at 50% 38%, rgba(253, 251, 245, 0.5), transparent 72%);
  }

  &__grain {
    position: absolute;
    inset: 0;
    @include paper-grain(0.1);
  }

  &__inner {
    position: relative;
    z-index: 1;
    padding-top: calc(#{$header-height} + #{$sp-12});
    padding-bottom: $sp-12;
    text-align: center;
    // 设计稿山水区高 ~350/1536，桌面端给足画幅让左右山景与中央标题舒展
    min-height: 408px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
  }

  &__poem {
    position: absolute;
    right: $sp-10;
    top: calc(#{$header-height} + #{$sp-6});
    text-align: left;
    font-family: $font-brush;
    font-size: $fs-lg;
    line-height: 1.85;
    color: $color-primary-700;
    opacity: 0.72;
  }

  &__title {
    font-size: 62px;
    color: $color-ink-900;
    letter-spacing: 0.12em;
    display: inline-flex;
    align-items: flex-start;
    gap: $sp-3;
    text-shadow: 0 2px 16px rgba(253, 251, 245, 0.7);
  }

  &__seal {
    align-self: flex-start;
    margin-top: 10px;
    padding: 4px 6px;
    font-size: $fs-sm;
    font-family: $font-sans;
    letter-spacing: 0.1em;
    color: #fff;
    background: $color-cinnabar-500;
    border-radius: 4px;
    transform: rotate(-4deg);
  }

  &__slogan {
    margin-top: $sp-5;
    font-size: $fs-xl;
    color: $color-ink-800;
    letter-spacing: 0.08em;
    text-shadow: 0 1px 10px rgba(253, 251, 245, 0.8);
  }

  &__sub {
    margin-top: $sp-3;
    font-size: $fs-base;
    color: $color-ink-600;
    letter-spacing: 0.05em;
  }
}

// ---------- 分类卡 ----------
.home-cats {
  position: relative;
  z-index: 2;
  margin-top: -#{$sp-10};
  display: grid;
  // C5：列数走装修树 CSS 变量，默认树 7 列与旧硬编码一致；md 以下横滑模式不受影响
  grid-template-columns: repeat(var(--cats-cols, 7), 1fr);
  gap: $sp-3;

  &__item {
    padding: 0;
    overflow: hidden;
  }

  &__cover {
    width: 100%;
    flex-shrink: 0;
  }

  &__text {
    display: flex;
    align-items: center;
    gap: $sp-2;
    padding: $sp-3;
  }

  &__icon {
    flex-shrink: 0;
    width: 32px;
    height: 32px;
    border-radius: 50%;
    @include flex-center;
  }

  &__meta {
    min-width: 0;
    display: flex;
    flex-direction: column;
  }

  &__label {
    font-size: $fs-md;
    font-weight: 600;
    color: $color-ink-900;
    white-space: nowrap;
  }

  &__sub {
    margin-top: 1px;
    font-size: $fs-xs;
    color: $color-ink-500;
    @include ellipsis;
  }
}

// ---------- 三栏看板（山水雾化底 + 磨砂浮卡） ----------
.home-board {
  position: relative;
  margin-top: $sp-4;
  padding: $sp-5 0 $sp-8;
  // 注意：section 不能加 overflow:hidden，否则左栏 position:sticky 失效；裁剪交给 media 层

  &__media {
    position: absolute;
    inset: 0;
    overflow: hidden;

    // Seedream 雾化母版自带山海色相，仅叠一层很淡的青蓝晕染统一卡缝间色温
    &::after {
      content: '';
      position: absolute;
      inset: 0;
      background:
        radial-gradient(120% 95% at 78% 26%, rgba(47, 109, 150, 0.06), transparent 62%),
        linear-gradient(180deg, rgba(47, 109, 150, 0.04), rgba(236, 243, 248, 0) 55%);
    }
  }

  &__bg {
    width: 100%;
    height: 100%;
    object-fit: cover;
    // 偏下取景，让层峦与云海落在卡片缝隙区，底缘 PAPER 渐隐由素材本身负责
    object-position: center 32%;
    filter: saturate(1.2) contrast(1.04);
  }

  &__grid {
    position: relative;
    z-index: 1;
    display: grid;
    grid-template-columns: 248px minmax(0, 1fr) 308px;
    gap: $sp-5;
    align-items: start;

    // 网格子项默认 min-width:auto 会被 ECharts/长内容撑破窄屏，统一允许收缩
    > * {
      min-width: 0;
    }
  }
}

// 看板浮卡：半透宣纸 + 背景模糊，山水雾色从卡面渗出，对齐设计稿磨砂白卡
.home-board .home-filter.card,
.home-board .home-rail__block.card {
  background: rgba(255, 254, 251, 0.82);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
}

.home-filter {
  padding: $sp-4;
  position: sticky;
  top: calc(#{$header-height} + #{$sp-4});

  &__tabs {
    display: flex;
    margin-bottom: $sp-4;
    border-bottom: 1px solid $color-paper-300;
  }

  &__tab {
    flex: 1;
    padding: $sp-2 0;
    font-size: $fs-base;
    color: $color-ink-500;
    position: relative;

    &.is-active {
      color: $color-primary-700;
      font-weight: 600;
      &::after {
        content: '';
        position: absolute;
        left: 12%;
        right: 12%;
        bottom: -1px;
        height: 3px;
        border-radius: $radius-pill;
        background: linear-gradient(90deg, $color-primary-500, $color-jade-500);
      }
    }
  }

  &__group {
    margin-bottom: $sp-5;
  }

  &__name {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: $fs-sm;
    font-weight: 600;
    color: $color-ink-700;
    margin-bottom: $sp-2;
  }

  &__select {
    width: 100%;
    margin-bottom: $sp-2;
    padding: 8px $sp-3;
    font-size: $fs-sm;
    color: $color-ink-700;
    border: 1px solid $color-paper-300;
    border-radius: $radius-base;
    background: $color-card;
    outline: none;

    &:focus {
      border-color: $color-primary-400;
    }
    &:disabled {
      color: $color-ink-400;
      background: $color-paper-100;
    }
  }

  &__chips {
    display: flex;
    flex-wrap: wrap;
    gap: $sp-2;
  }
}

.mini-chip {
  padding: 5px 12px;
  font-size: $fs-xs;
  border-radius: $radius-pill;
  color: $color-ink-600;
  background: $color-paper-100;
  border: 1px solid transparent;
  transition: all $transition-base;

  &.is-active {
    color: $color-primary-700;
    background: $color-primary-50;
    border-color: $color-primary-300;
  }
}

.home-map {
  // bare 模式下 InkMap 无纸卡 chrome，外层仅负责定位与加载态占位
  position: relative;
  min-height: 480px;
  border-radius: $radius-lg;

  // 地图边界加载前，磨砂浮层托住加载文案，避免文字直接压在山水雾色上
  .loading-block {
    height: 480px;
    margin: 0;
    border-radius: $radius-lg;
    background: rgba(255, 254, 251, 0.66);
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
    border: 1px solid rgba(143, 103, 51, 0.14);
  }

  &__poem {
    position: absolute;
    right: $sp-6;
    bottom: 76px;
    z-index: 3;
    font-size: $fs-xl;
    line-height: 1.5;
    color: $color-primary-700;
    opacity: 0.78;
    pointer-events: none;
    text-shadow: 0 1px 8px rgba(253, 251, 245, 0.9);
  }

  &__layers {
    position: absolute;
    right: $sp-5;
    bottom: $sp-5;
    z-index: 4;
    display: flex;
    background: rgba(255, 254, 251, 0.92);
    border: 1px solid $color-paper-300;
    border-radius: $radius-base;
    overflow: hidden;
    box-shadow: $shadow-sm;
  }

  &__layer {
    padding: 7px 18px;
    font-size: $fs-sm;
    color: $color-ink-600;

    &.is-active {
      color: #fff;
      background: $color-primary-600;
      font-weight: 600;
    }
  }

}

// ---------- 右栏 ----------
.home-rail {
  display: flex;
  flex-direction: column;
  gap: $sp-5;

  &__block {
    padding: $sp-5;
  }

  &__head {
    @include flex-between;
    margin-bottom: $sp-4;

    h2 {
      font-size: $fs-lg;
      font-weight: 600;
      color: $color-ink-900;
    }
    span {
      font-size: $fs-xs;
      color: $color-ink-400;
    }
  }

  &__more {
    font-size: $fs-xs;
    color: $color-primary-600;
  }
}

// 平台数据：3×2 大数字网格（对齐原型，无图标砖）
.home-stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: $sp-4 $sp-2;
}

.home-stat {
  text-align: center;

  &__value {
    font-family: $font-song;
    font-size: $fs-2xl;
    font-weight: 700;
    color: $color-primary-700;
    line-height: 1.2;
  }

  &__label {
    margin-top: 2px;
    font-size: $fs-xs;
    color: $color-ink-500;
    @include ellipsis;
  }
}

.home-news {
  display: flex;
  flex-direction: column;
  gap: $sp-3;

  li {
    display: flex;
    align-items: center;
    gap: $sp-2;
    font-size: $fs-sm;
  }

  &__dot {
    flex-shrink: 0;
    width: 7px;
    height: 7px;
    border-radius: 50%;
  }
  &__title {
    flex: 1;
    color: $color-ink-700;
    @include ellipsis;
  }
  &__date {
    flex-shrink: 0;
    font-size: $fs-xs;
    color: $color-ink-400;
  }
}

.dot--primary { background: $color-primary-500; }
.dot--cinnabar { background: $color-cinnabar-500; }
.dot--jade { background: $color-jade-500; }
.dot--ochre { background: $color-ochre-500; }

// AI 横幅：半透浅色卡 + 机器人插画，与看板磨砂浮卡同一语言
.home-ai {
  position: relative;
  padding: $sp-5;
  overflow: hidden;
  border: none;
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  background: linear-gradient(
    120deg,
    rgba(238, 244, 248, 0.88) 0%,
    rgba(255, 254, 251, 0.8) 62%,
    rgba(237, 247, 244, 0.88) 100%
  );

  &__text {
    position: relative;
    z-index: 1;
    max-width: 70%;
    h2 {
      font-size: $fs-lg;
      color: $color-primary-800;
      margin-bottom: $sp-2;
    }
    p {
      font-size: $fs-sm;
      color: $color-ink-500;
      margin-bottom: $sp-4;
    }
  }

  &__btn {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 8px 16px;
    border-radius: $radius-pill;
    font-size: $fs-sm;
    font-weight: 600;
    color: #fff;
    background: linear-gradient(135deg, $color-primary-500, $color-primary-700);
    box-shadow: $shadow-xs;
  }

  &__robot {
    position: absolute;
    right: $sp-4;
    bottom: $sp-4;
    width: 96px;
    height: 88px;
  }
}

// ---------- 条目分区 ----------
.home-strip {
  padding-top: $sp-12;
  padding-bottom: $sp-16;

  &__head {
    @include flex-between;
    gap: $sp-4;
    margin-bottom: $sp-5;
  }

  &__more {
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    gap: 2px;
    font-size: $fs-sm;
    color: $color-ink-500;
    &:hover {
      color: $color-primary-600;
    }
  }

  &__grid {
    display: grid;
    // C5：各断点列数均由装修树注入变量，fallback 与改造前硬编码逐项相同
    grid-template-columns: repeat(var(--strip-cols, 6), 1fr);
    gap: $sp-4;
  }
}

// ---------- 响应式 ----------
@include respond-to(xl) {
  .home-strip__grid {
    grid-template-columns: repeat(var(--strip-cols-xl, 3), 1fr);
  }
}

@include respond-to(lg) {
  .home-hero__poem {
    display: none;
  }
  .home-cats {
    grid-template-columns: repeat(var(--cats-cols-lg, 4), 1fr);
    margin-top: -$sp-8;
  }
  .home-board__grid {
    grid-template-columns: 1fr;
  }
  .home-filter {
    position: static;
  }
  .home-strip__grid {
    grid-template-columns: repeat(var(--strip-cols-lg, 3), 1fr);
  }
}

@include respond-to(md) {
  .home-hero {
    margin-top: 0;
    .home-hero__inner {
      padding-top: $sp-10;
      min-height: 320px;
    }
    // 窄屏 cover 只余中央窄条，改取左翼泰山古建松崖立景
    .home-hero__bg {
      object-position: 16% 45%;
    }
  }
  .home-board {
    padding: $sp-4 0 $sp-6;
  }
  .home-hero__title {
    font-size: $fs-4xl;
  }
  .home-hero__slogan {
    font-size: $fs-md;
  }
  .home-cats {
    display: flex;
    overflow-x: auto;
    gap: $sp-3;
    padding-bottom: $sp-2;
    @include slim-scroll;

    .home-cats__item {
      flex: 0 0 168px;
    }
  }
  // 窄屏分区头纵向堆叠：Tab 独占整行可横滑，避免五个标签被「查看更多」挤裁
  // flex-between 自带 align-items:center，列向下会让标签按内容撑宽，需显式 stretch
  .home-strip__head {
    flex-direction: column;
    align-items: stretch;
    gap: $sp-2;
  }
  .home-strip__more {
    align-self: flex-end;
  }
  .home-strip__grid {
    grid-template-columns: repeat(var(--strip-cols-md, 2), 1fr);
  }
  .home-map__poem {
    display: none;
  }
}

@include respond-to(sm) {
  .home-strip__grid {
    grid-template-columns: repeat(var(--strip-cols-sm, 1), 1fr);
  }
}
</style>
