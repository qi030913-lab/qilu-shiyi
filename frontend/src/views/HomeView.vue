<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'
import { useEntryStore } from '@/stores/entry'
import { useMapStore } from '@/stores/map'
import { useSiteStore } from '@/stores/site'
import { getPlatformStats, getLatestNews } from '@/api/stats'
import { getRegionStats, getRegions, getRegionChildren, getRegionTowns, type RegionStat, type RegionTown } from '@/api/region'
import { listEntries } from '@/api/entry'
import { listWorks } from '@/api/work'
import { categorySubtitles } from '@/constants/labels'
import { visualOf } from '@/utils/categoryVisual'
import {
  catsGridVars,
  sectionOrderMap,
  stripGridVars,
  visibleOrdered,
} from '@/utils/layoutView'
import InkMap from '@/components/maps/InkMap/InkMap.vue'
import InkTabs, { type TabItem } from '@/components/ink/InkTabs.vue'
import InkButton from '@/components/ink/InkButton.vue'
import InkIcon from '@/components/common/InkIcon.vue'
import EntryCard from '@/components/common/EntryCard.vue'
import EntryCardSkeleton from '@/components/common/EntryCardSkeleton.vue'
import WorkCard from '@/components/common/WorkCard.vue'
import WorkCardSkeleton from '@/components/common/WorkCardSkeleton.vue'
import CategoryCover from '@/components/common/CategoryCover.vue'
import BannerCarousel from '@/components/siteops/BannerCarousel.vue'
import LoadingBlock from '@/components/ink/LoadingBlock.vue'
import InkSkeleton from '@/components/ink/InkSkeleton.vue'
import EmptyState from '@/components/ink/EmptyState.vue'
import type { MapMarker } from '@/components/maps/InkMap/layers/scatter'
import type { NewsItem, PlatformStat, Region, Work } from '@/types'

const router = useRouter()
const entryStore = useEntryStore()
const mapStore = useMapStore()
const { categories, list, loading } = storeToRefs(entryStore)

// ---- C5 站点装修：首页全部文案/显隐/排序/列数来自 site store，默认树与旧硬编码逐项同值 ----
const site = useSiteStore()
const layout = computed(() => site.tree)
const branding = computed(() => layout.value.branding)
const homeCfg = computed(() => layout.value.home)
const heroCfg = computed(() => branding.value.hero)
// 默认透出全局固定山水层；仅管理员上传自定义底图时才铺图
const heroBgSrc = computed(() => heroCfg.value.imageUrl ?? '')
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
const provinces = ref<Region[]>([])
const cities = ref<Region[]>([])
// 右栏统计/动态首载骨架：数据区不再空白弹入
const railLoading = ref(true)
// 分类卡首载骨架
const catsLoading = ref(true)

// ---- 条目分区 Tab（key 白名单与 switchTab 分支硬契约，label/显隐/排序走装修树）----
const homeTab = ref('featured')
const stripKind = ref<'entries' | 'works'>('entries')
const works = ref<Work[]>([])
const worksLoading = ref(false)

// ---- 左侧检索面板（topic/source 存 chip key；topic key 对齐 taxonomy.Topic）----
const cityAdcode = ref('')
// 行政区四级联动（与条目页筛选面板同链路）：省 → 市 → 区县 → 乡镇/村
const provinceCode = ref('370000')
const districtCode = ref('')
const homeDistricts = ref<Region[]>([])
const districtsLoading = ref(false)
const townName = ref('')
const homeTowns = ref<RegionTown[]>([])
const townsLoading = ref(false)
const statusKey = ref('all')
const topic = ref('')
const source = ref('')
const filterTab = ref('entry')

// 窄屏档位：地图卡高度与点景密度跟随视口（对齐静态高保真版移动双列布局）
const narrow = ref(false)
let narrowMq: MediaQueryList | null = null
function onNarrowChange(e: MediaQueryListEvent | MediaQueryList) {
  narrow.value = e.matches
}
const mapHeight = computed(() => (narrow.value ? 320 : 648))

const dotClass: Record<string, string> = {
  primary: 'dot--primary',
  cinnabar: 'dot--cinnabar',
  jade: 'dot--jade',
  ochre: 'dot--ochre',
}

const catVisual = (key: string) => visualOf(key)

// 毛笔字体缺间隔号字形，slogan 的 · 拆出来走 sans 小中点
const sloganParts = computed(() => heroCfg.value.slogan.split(/(·)/))

onMounted(async () => {
  narrowMq = window.matchMedia('(max-width: 860px)')
  narrow.value = narrowMq.matches
  narrowMq.addEventListener('change', onNarrowChange)
  mapStore.reset()
  await Promise.all([
    entryStore
      .fetchCategories()
      .finally(() => {
        catsLoading.value = false
      }),
    entryStore.fetchList({ page: 1, pageSize: stripPageSize.value, status: 'featured' }),
    loadMapData(),
    loadRailData(),
  ])
})
onUnmounted(() => narrowMq?.removeEventListener('change', onNarrowChange))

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
  try {
    const [statResp, newsResp, regionResp] = await Promise.all([
      getPlatformStats(),
      getLatestNews(),
      getRegions(),
    ])
    stats.value = statResp
    news.value = newsResp
    provinces.value = regionResp.filter((r) => r.adcode === 370000)
    if (!provinces.value.length) {
      provinces.value = [{ adcode: 370000, name: '山东省', level: 'province', center: [118.31, 36.07] }]
    }
    cities.value = regionResp.filter((r) => r.adcode !== 370000)
  } finally {
    railLoading.value = false
  }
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
  // 卫星档由 InkMap 的 satellite 层承接：真实影像裁成省域形状 + 深海光晕 + 夜光城市
  mapLayer.value = layer
}

function searchEntries() {
  const query: Record<string, string> = {}
  // 区县选中时优先用区县码（条目页兼容市/区县两粒度），否则用地市码
  const effectiveAdcode = districtCode.value || cityAdcode.value
  if (effectiveAdcode) query.adcode = effectiveAdcode
  if (townName.value.trim()) query.regionName = townName.value.trim()
  if (statusKey.value !== 'all') query.status = statusKey.value
  // C5 修链：chip key 对齐 taxonomy.Topic（yellow_river/grand_canal/red），改传 topicKey；
  // 旧实现误传中文 label 作 tag，Tag 表无此名，跳转后筛选必空
  if (topic.value) query.topicKey = topic.value
  // 一期已知缺口：后端 list_entries 不接收 source 过滤，参数仅承载选中态，落地后被静默忽略
  if (source.value) query.source = source.value
  router.push({ path: '/entries', query })
}

// 选定地市后懒加载下辖区县（与条目页 /regions/{adcode}/children 同源）
async function loadHomeDistricts(adcode: string) {
  if (!adcode) {
    homeDistricts.value = []
    return
  }
  districtsLoading.value = true
  try {
    homeDistricts.value = await getRegionChildren(Number(adcode))
  } finally {
    districtsLoading.value = false
  }
}

watch(cityAdcode, (val) => {
  districtCode.value = ''
  void loadHomeDistricts(val)
})

// 乡镇/村下拉选项：选定区县后按区内条目原始地名聚合拉取（词表导入后仅换后端数据源）
async function loadHomeTowns(adcode: string) {
  if (!adcode) {
    homeTowns.value = []
    return
  }
  townsLoading.value = true
  try {
    homeTowns.value = await getRegionTowns(Number(adcode))
  } finally {
    townsLoading.value = false
  }
}

watch(districtCode, (val) => {
  townName.value = ''
  void loadHomeTowns(val)
})

const homeTownLabel = computed(() => {
  if (!districtCode.value) return '请先选区县'
  if (townsLoading.value) return '乡镇加载中…'
  return homeTowns.value.length ? '全部乡镇/村' : '暂无乡镇/村数据'
})

function onHomeProvinceChange() {
  cityAdcode.value = ''
  districtCode.value = ''
  townName.value = ''
  homeDistricts.value = []
}

function pickChip(group: 'status' | 'topic' | 'source', key: string) {
  if (group === 'status') statusKey.value = statusKey.value === key ? 'all' : key
  if (group === 'topic') topic.value = topic.value === key ? '' : key
  if (group === 'source') source.value = source.value === key ? '' : key
}
</script>

<template>
  <div class="home" :style="homeCssVars">
    <!-- ============ 山水舞台：Hero + 分类卡 + 看板共用全局固定水墨底 ============ -->
    <!-- 舞台内含三个可排序分区，其 flex order 取末位 board 的序号与条带区比较；分区只许 v-show 不许 v-if，保住负 margin 叠压 -->
    <div class="home-stage" :style="{ order: sectionOrder.board }">
    <!-- ============ 水墨山水 Hero（全局固定山水 + 顶部纸罩 + 文字重绘） ============ -->
    <section
      v-show="sectionVisible.hero"
      class="home-hero"
      :style="{ order: sectionOrder.hero }"
    >
      <div v-if="heroBgSrc" class="home-hero__media">
        <img class="home-hero__bg" :src="heroBgSrc" alt="" aria-hidden="true" />
        <div class="home-hero__veil" aria-hidden="true" />
      </div>
      <div class="home-hero__inner container">
        <h1 class="home-hero__title brush-title">
          {{ heroCfg.title }}
          <span class="home-hero__seal">{{ heroCfg.sealText }}</span>
        </h1>
        <p class="home-hero__slogan">
          <template v-for="(part, i) in sloganParts" :key="i">
            <i v-if="part === '·'" class="home-hero__dot">·</i>
            <template v-else>{{ part }}</template>
          </template>
        </p>
        <p class="home-hero__sub">{{ heroCfg.sub }}</p>
      </div>
      <div class="home-hero__poem" aria-hidden="true">
        <p v-for="(line, pi) in heroCfg.poem" :key="pi">{{ line }}</p>
      </div>
    </section>

    <!-- ============ C4 运营 Banner 轮播（无启用数据时组件零 DOM，不占布局） ============ -->
    <!-- order 跟随 Hero：管理员重排 Hero 后轮播仍贴在其下一位 -->
    <BannerCarousel :style="{ order: sectionOrder.hero }" />

    <!-- ============ 七大分类卡（上浮压住 Hero 底边） ============ -->
    <section
      v-show="sectionVisible.cats"
      class="container home-cats"
      :style="{ order: sectionOrder.cats }"
    >
      <!-- 分类首载骨架：与真实卡片同构，避免数据到达后网格跳动 -->
      <template v-if="catsLoading">
        <div v-for="i in 7" :key="`cat-skel-${i}`" class="home-cats__item home-cats__item--skeleton">
          <InkSkeleton height="108px" radius="0" />
          <div class="home-cats__body">
            <div class="home-cats__head">
              <InkSkeleton width="32px" height="32px" radius="10px" />
              <InkSkeleton width="56%" height="18px" />
            </div>
            <InkSkeleton height="14px" width="86%" />
          </div>
        </div>
      </template>
      <p v-else-if="!categories.length" class="home-cats__empty">暂无分类数据</p>
      <RouterLink
        v-for="cat in categories"
        :key="cat.key"
        :to="`/entries?categoryKey=${cat.key}`"
        class="home-cats__item"
      >
        <CategoryCover :category-key="cat.key" :show-glyph="false" class="home-cats__cover" height="108px" />
        <div class="home-cats__body">
          <div class="home-cats__head">
            <span class="home-cats__icon" :style="{ background: catVisual(cat.key).color }">
              <InkIcon :name="catVisual(cat.key).icon" :size="16" :stroke-width="1.9" />
            </span>
            <span class="home-cats__name" :style="{ color: catVisual(cat.key).color }">{{ cat.label }}</span>
          </div>
          <p class="home-cats__desc">{{ categorySubtitles[cat.key] }}</p>
        </div>
      </RouterLink>
    </section>

    <!-- ============ 三栏主区：检索 / 青绿山水地图 / 数据（全局山水底 + 素纸卡） ============ -->
    <section
      v-show="sectionVisible.board"
      class="home-board"
      :style="{ order: sectionOrder.board }"
    >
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

        <div class="home-filter__body">
          <div class="home-filter__group">
            <p class="home-filter__name"><InkIcon name="home" :size="16" /> 按来源</p>
            <div class="home-filter__selects">
              <label class="home-filter__select">
                <select v-model="provinceCode" aria-label="省份" @change="onHomeProvinceChange">
                  <option v-for="p in provinces" :key="p.adcode" :value="String(p.adcode)">{{ p.name }}</option>
                </select>
              </label>
              <label class="home-filter__select">
                <select v-model="cityAdcode" :disabled="railLoading" aria-label="地市">
                  <option value="">{{ railLoading ? '地市加载中…' : '选择地市' }}</option>
                  <option v-for="c in cities" :key="c.adcode" :value="String(c.adcode)">{{ c.name }}</option>
                </select>
              </label>
              <label class="home-filter__select">
                <select
                  v-model="districtCode"
                  :disabled="!cityAdcode"
                  aria-label="区县"
                >
                  <option value="">{{ cityAdcode ? (districtsLoading ? '区县加载中…' : '全部区县') : '请先选地市' }}</option>
                  <option v-for="d in homeDistricts" :key="d.adcode" :value="String(d.adcode)">{{ d.name }}</option>
                </select>
              </label>
              <label class="home-filter__select">
                <select
                  v-model="townName"
                  :disabled="!districtCode"
                  :title="districtCode ? '选项来自区内条目原始地名' : '需先选择区县'"
                  aria-label="乡镇/村"
                >
                  <option value="">{{ homeTownLabel }}</option>
                  <option v-for="t in homeTowns" :key="t.name" :value="t.name">{{ t.name }}（{{ t.entryCount }}）</option>
                </select>
              </label>
            </div>
          </div>

          <div class="home-filter__group">
            <p class="home-filter__name"><InkIcon name="clock" :size="16" /> 按状态</p>
            <div class="home-filter__chips">
              <button
                v-for="s in statusChips"
                :key="s.key"
                class="home-chip"
                :class="{ 'is-active': statusKey === s.key }"
                @click="pickChip('status', s.key)"
              >
                {{ s.label }}
              </button>
            </div>
          </div>

          <div class="home-filter__group">
            <p class="home-filter__name"><InkIcon name="tag" :size="16" /> 按专题</p>
            <div class="home-filter__chips">
              <button
                v-for="t in topicChips"
                :key="t.key"
                class="home-chip"
                :class="{ 'is-active': topic === t.key }"
                @click="pickChip('topic', t.key)"
              >
                {{ t.label }}
              </button>
            </div>
          </div>

          <div class="home-filter__group">
            <p class="home-filter__name"><InkIcon name="users" :size="16" /> 按供稿</p>
            <div class="home-filter__chips">
              <button
                v-for="c in sourceChips"
                :key="c.key"
                class="home-chip"
                :class="{ 'is-active': source === c.key }"
                @click="pickChip('source', c.key)"
              >
                {{ c.label }}
              </button>
            </div>
          </div>
        </div>

        <div class="home-filter__actions">
          <InkButton block class="home-filter__btn" @click="searchEntries">
            <InkIcon name="search" :size="17" /> 搜索条目
          </InkButton>
        </div>
      </aside>

      <!-- 中：青绿山水地图（远山云海舞台 + 茶金边界 + 白色市名 + 点景插画；卫星档切换真实影像） -->
      <div
        v-show="boardBlocks.map"
        class="home-map"
        :class="{ 'home-map--satellite': mapLayer === 'satellite' }"
      >
        <LoadingBlock v-if="mapLoading" text="正在铺陈水墨地图…" :min-height="`${mapHeight}px`" />
        <template v-else>
          <InkMap
            bare
            landmarks
            readonly
            :markers="markers"
            :region-stats="regionStats"
            :height="mapHeight"
            :show-decor="false"
            :satellite="mapLayer === 'satellite'"
            class="home-map__chart"
          />
          <div class="home-map__compass" aria-hidden="true">
            <b>N</b>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
              <path d="M12 3v18M12 3l-4 6h8l-4-6Z" fill="currentColor" stroke="none" />
            </svg>
          </div>
          <p class="home-map__poem home-map__poem--desk brush-title">一图阅齐鲁<br />拾遗见山河</p>
          <p class="home-map__poem home-map__poem--mobile brush-title">一图览齐鲁<br />拾遗见山河</p>
          <p class="home-map__sea brush-title" aria-hidden="true">黄海</p>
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
          <InkButton size="sm" class="home-map__explore" @click="router.push('/map')">
            <InkIcon name="mapPin" :size="16" /> 探索齐鲁地图
          </InkButton>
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
            <template v-if="railLoading">
              <div v-for="i in 4" :key="`stat-skel-${i}`" class="home-stat home-stat--skeleton">
                <!-- 19px×1.2 ≈ 23px 数值行 + 2px 间距 + 11.5px×1.6 ≈ 18px 标签行，对齐真实行高 -->
                <InkSkeleton height="23px" width="72%" />
                <InkSkeleton height="18px" width="48%" />
              </div>
            </template>
            <p v-else-if="!stats.length" class="home-rail__empty home-rail__empty--stats">暂无数据</p>
            <div v-for="s in stats" :key="s.key" class="home-stat ink-fade-in">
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
          <ul v-if="railLoading" class="home-news">
            <!-- 占位条数与行高须与后端 /news（最多 5 条）及真实 li（13px × 1.6 行高 ≈ 21px）对齐，避免加载前后卡片高度跳动 -->
            <li v-for="i in 5" :key="`news-skel-${i}`" class="home-news--skeleton">
              <InkSkeleton width="8px" height="8px" radius="50%" />
              <InkSkeleton height="21px" :width="i % 2 ? '72%' : '58%'" />
            </li>
          </ul>
          <ul v-else-if="news.length" class="home-news ink-fade-in">
            <li v-for="n in news" :key="n.id">
              <span class="home-news__dot" :class="dotClass[n.dot] ?? 'dot--primary'" />
              <span class="home-news__title">{{ n.title }}</span>
              <span class="home-news__date home-news__date--full">{{ n.date }}</span>
              <span class="home-news__date home-news__date--short">{{ n.date.slice(5) }}</span>
            </li>
          </ul>
          <p v-else class="home-rail__empty home-rail__empty--news">暂无动态</p>
        </div>

        <!-- rail 为纵向 flex：统计/动态固定 10/20，AI 横幅取分区序号*10，拖到最前时可物理上移；双显隐闸：分区开关 + 自身开关 -->
        <RouterLink
          v-show="sectionVisible.aiBanner && aiBannerCfg.visible"
          :to="aiBannerCfg.link"
          class="home-ai"
          :style="{ order: (sectionOrder.aiBanner ?? 4) * 10 }"
        >
          <div class="home-ai__text">
            <h2>{{ aiBannerCfg.title }}</h2>
            <p>{{ aiBannerCfg.desc }}</p>
            <span class="home-ai__btn">{{ aiBannerCfg.buttonText }} <InkIcon name="arrowRight" :size="13" /></span>
          </div>
          <svg class="home-ai__robot" viewBox="0 0 120 120" fill="none" aria-hidden="true">
            <path d="M60 14v9" stroke="#2f6d96" stroke-width="3" stroke-linecap="round" />
            <circle cx="60" cy="11" r="5.5" fill="#4d88ae" />
            <rect x="26" y="26" width="68" height="56" rx="17" fill="#fdfefe" stroke="#2f6d96" stroke-width="3" />
            <rect x="19" y="42" width="8" height="22" rx="4" fill="#7daac8" />
            <rect x="93" y="42" width="8" height="22" rx="4" fill="#7daac8" />
            <rect x="36" y="40" width="48" height="27" rx="13.5" fill="#163850" />
            <circle cx="50" cy="53.5" r="4.5" fill="#7dd3fc" />
            <circle cx="70" cy="53.5" r="4.5" fill="#7dd3fc" />
            <path d="M52 61c2.4 2.6 5.6 3.4 8 0" stroke="#7dd3fc" stroke-width="2.4" stroke-linecap="round" />
            <circle cx="46" cy="76" r="3.2" fill="#adcbdf" />
            <circle cx="60" cy="76" r="3.2" fill="#adcbdf" />
            <circle cx="74" cy="76" r="3.2" fill="#adcbdf" />
            <path d="M47 92c4 4 22 4 26 0" stroke="#2f6d96" stroke-width="3" stroke-linecap="round" />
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
      class="container home-strip card"
      :style="{ order: sectionOrder.strip }"
    >
      <div class="home-strip__head">
        <InkTabs :model-value="homeTab" :tabs="stripTabs" class="home-strip__tabs" @change="switchTab" />
        <RouterLink :to="stripKind === 'works' ? '/works' : '/entries'" class="home-strip__more">
          查看更多 <InkIcon name="arrowRight" :size="15" />
        </RouterLink>
      </div>

      <!-- 分区骨架：与真实条带卡同构（entries→home 变体 / works→作品卡），条数 = stripPageSize -->
      <div v-if="loading || worksLoading" class="home-strip__grid" aria-hidden="true">
        <template v-if="stripKind === 'entries'">
          <EntryCardSkeleton v-for="i in stripPageSize" :key="`strip-eskel-${i}`" variant="home" />
        </template>
        <template v-else>
          <WorkCardSkeleton v-for="i in stripPageSize" :key="`strip-wskel-${i}`" />
        </template>
      </div>
      <div v-else-if="stripKind === 'entries' && list.items.length" class="home-strip__grid ink-fade-in">
        <EntryCard v-for="entry in list.items" :key="entry.id" :entry="entry" variant="home" />
      </div>
      <div v-else-if="stripKind === 'works' && works.length" class="home-strip__grid ink-fade-in">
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

// C5：根与舞台改为纵向 flex 容器，分区排序经内联 order 生效（flex 项不发生 margin 折叠，
// 但现有相邻边距本就无折叠依赖，负 margin 叠压关系逐像素保留，默认树 order 即 DOM 序）
.home {
  display: flex;
  flex-direction: column;
}

// ---------- 山水舞台（Hero + 分类 + 看板共用全局固定水墨底） ----------
.home-stage {
  position: relative;
  display: flex;
  flex-direction: column;
}

// ---------- Hero ----------
.home-hero {
  position: relative;
  // 上提一个头部高度，让半透导航直接叠在山水上
  margin-top: calc(-1 * #{$header-height});
  padding-top: $header-height;
  min-height: 392px;
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  overflow: hidden;

  // 顶部纸罩压暗保证标题可读，底部完全透明与全局背景无缝衔接
  &::before {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(180deg,
      rgba(245, 249, 252, 0.45) 0%,
      rgba(245, 249, 252, 0.08) 42%,
      rgba(238, 244, 248, 0) 76%);
    pointer-events: none;
  }

  // 自定义上传底图（装修树）才铺图
  &__media {
    position: absolute;
    inset: 0;
  }
  &__bg {
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: center 38%;
  }
  &__veil {
    position: absolute;
    inset: 0;
    background: linear-gradient(180deg,
      rgba(245, 249, 252, 0.45) 0%,
      rgba(245, 249, 252, 0.08) 42%,
      rgba(238, 244, 248, 0.84) 100%);
  }

  &__inner {
    position: relative;
    z-index: 2;
    padding: 46px 24px 58px;
  }

  &__title {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 14px;
    font-size: 66px;
    line-height: 1.1;
    color: $color-ink-900;
    letter-spacing: 0.1em;
    text-shadow: 0 2px 14px rgba(255, 255, 255, 0.75);
  }

  &__seal {
    align-self: flex-start;
    margin-top: 8px;
    width: 26px;
    height: 34px;
    padding-block: 3px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: linear-gradient(160deg, #d4503f, $color-cinnabar-600);
    color: #fff7f0;
    font-family: $font-brush;
    font-size: 15px;
    line-height: 1.05;
    writing-mode: vertical-rl;
    border-radius: $radius-sm;
    box-shadow: inset 0 0 0 1.5px rgba(255, 240, 235, 0.55), 0 2px 6px rgba(169, 50, 38, 0.35);
    letter-spacing: 0;
  }

  &__slogan {
    margin-top: 14px;
    font-size: 23px;
    font-weight: 700;
    color: $color-ink-800;
    letter-spacing: 0.06em;
  }
  &__dot {
    font-style: normal;
    color: $color-primary-500;
    margin-inline: 10px;
  }

  &__sub {
    margin-top: 10px;
    font-size: 14.5px;
    color: $color-ink-600;
    letter-spacing: 0.12em;
  }

  &__poem {
    position: absolute;
    right: 5.5%;
    top: 31%;
    z-index: 2;
    transform: rotate(-9deg);
    font-family: $font-brush;
    font-size: 21px;
    line-height: 1.75;
    color: rgba(44, 62, 72, 0.78);
    text-align: left;
    letter-spacing: 0.12em;

    p { white-space: nowrap; }
  }
}

// ---------- 七分类卡（上浮压住 Hero 底边） ----------
.home-cats__item--skeleton {
  cursor: default;
  pointer-events: none;

  &:hover {
    transform: none;
    box-shadow: $shadow-sm;
  }
}

.home-cats {
  position: relative;
  z-index: 3;
  margin-top: -40px;
  display: grid;
  // C5：列数走装修树 CSS 变量，默认树 7 列与旧硬编码一致；md 以下横滑模式不受影响
  grid-template-columns: repeat(var(--cats-cols, 7), minmax(0, 1fr));
  gap: 14px;

  &__item {
    background: rgba(255, 254, 251, 0.96);
    border: $border-light;
    border-radius: $radius-lg;
    overflow: hidden;
    box-shadow: $shadow-sm;
    transition: transform $transition-base, box-shadow $transition-base;
    cursor: pointer;

    &:hover {
      transform: translateY(-5px);
      box-shadow: $shadow-base;
      .home-cats__cover :deep(img) { transform: scale(1.06); }
    }
  }

  &__cover {
    width: 100%;
    flex-shrink: 0;
    overflow: hidden;

    :deep(img) { transition: transform 0.5s ease; }
  }

  &__body { padding: 10px 12px 13px; }
  &__head {
    display: flex;
    align-items: center;
    gap: 7px;
  }

  &__icon {
    flex-shrink: 0;
    width: 27px;
    height: 27px;
    border-radius: 50%;
    @include flex-center;
    color: #fff;
  }

  &__name {
    font-size: 15.5px;
    font-weight: 700;
    letter-spacing: 0.02em;
    white-space: nowrap;
  }

  &__desc {
    margin-top: 5px;
    font-size: 11.5px;
    color: $color-ink-500;
    @include ellipsis;
  }
}

// ---------- 三栏主区 ----------
// 不再自绘背景：整块区域直接透出全局页面水墨底（index.scss body::before），
// 地图与玻璃卡悬浮其上
.home-board {
  position: relative;
  margin-top: 22px;

  // 素纸卡改玻璃悬浮：透出全局页面背景
  .card {
    background: rgba(252, 254, 253, 0.72);
    border-color: rgba(255, 255, 255, 0.65);
    box-shadow: 0 10px 30px rgba(21, 58, 90, 0.16);
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
  }

  &__grid {
    position: relative;
    z-index: 1;
    display: grid;
    grid-template-columns: 256px minmax(0, 1fr) 300px;
    gap: 18px;
    align-items: stretch;

    // 网格子项默认 min-width:auto 会被 ECharts/长内容撑破窄屏，统一允许收缩
    > * {
      min-width: 0;
    }
  }
}

.home-filter {
  align-self: stretch;
  position: sticky;
  top: calc(#{$header-height} + 14px);
  padding: 0 0 18px;
  overflow: hidden;
  // 纵向弹性布局：卡片撑满整行高度（与地图/右栏底边对齐），条件组均分剩余空间，搜索按钮沉底
  display: flex;
  flex-direction: column;

  &__tabs {
    display: grid;
    grid-template-columns: 1fr 1fr;
    border-bottom: $border-light;
  }

  &__tab {
    padding: 13px 0;
    font-size: 15px;
    font-weight: 600;
    color: $color-ink-500;
    position: relative;

    &.is-active {
      color: $color-primary-700;
      &::after {
        content: '';
        position: absolute;
        left: 22%;
        right: 22%;
        bottom: -1px;
        height: 3px;
        border-radius: 3px;
        background: linear-gradient(90deg, $color-primary-500, $color-primary-700);
      }
    }
  }

  &__body {
    flex: 1 1 auto;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 16px 16px 0;
  }

  &__group + &__group { margin-top: 18px; }

  &__name {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 13.5px;
    font-weight: 700;
    color: $color-ink-800;
    margin-bottom: 10px;

    :deep(svg) { color: $color-primary-600; }
  }

  &__selects { display: grid; gap: 8px; }
  &__select {
    position: relative;

    select {
      width: 100%;
      appearance: none;
      height: 38px;
      padding: 0 32px 0 12px;
      border: 1px solid rgba(31, 85, 122, 0.18);
      border-radius: $radius-base;
      background: #fff;
      font-size: 13px;
      color: $color-ink-700;
      outline: none;
      transition: border-color $transition-base;

      &:focus { border-color: $color-primary-400; }
      &:disabled { color: $color-ink-400; }
    }
    &::after {
      content: '';
      position: absolute;
      right: 12px;
      top: 50%;
      width: 7px;
      height: 7px;
      border-right: 1.8px solid $color-ink-500;
      border-bottom: 1.8px solid $color-ink-500;
      transform: translateY(-70%) rotate(45deg);
      pointer-events: none;
    }
  }

  &__chips {
    display: flex;
    flex-wrap: nowrap;
    gap: 6px;
  }

  // 外层负责左右留白，按钮 is-block 的 width:100% 只撑满内层，避免与外边距叠加后右侧溢出
  &__actions {
    padding: 18px 16px 0;
  }

  &__btn {
    width: 100%;
  }
}

.home-chip {
  // 侧栏定宽内整组等分一行：不折行、不溢出，文字居中（各选项字数相同，观感仍与自适应宽度一致）
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 1 1 0;
  min-width: 0;
  padding: 5px 0;
  border-radius: $radius-pill;
  border: 1px solid rgba(31, 85, 122, 0.2);
  background: #fff;
  color: $color-ink-700;
  font-size: 12.5px;
  white-space: nowrap;
  cursor: pointer;
  transition: all $transition-base;

  &:hover {
    border-color: $color-primary-400;
    color: $color-primary-600;
  }
  &.is-active {
    background: linear-gradient(140deg, $color-primary-500, $color-primary-700);
    border-color: transparent;
    color: #fff;
    box-shadow: 0 4px 12px rgba(31, 85, 122, 0.25);
  }
}

// ---------- 青绿山水地图（悬浮档：无纸卡外壳，直接浮在通版海面上） ----------
.home-map {
  position: relative;
  min-height: 648px;
  padding: 0;
  // 不再 overflow:hidden：让省域的悬空投影能探出区块边界

  // 卫星档：题字换浅色，压住夜色卫星影像周边的深海光晕
  &--satellite {
    .home-map__poem {
      color: rgba(234, 246, 255, 0.92);
      text-shadow: 0 1px 12px rgba(6, 30, 50, 0.85);
    }
    .home-map__sea {
      color: rgba(234, 246, 255, 0.92);
      text-shadow: 0 1px 12px rgba(6, 30, 50, 0.85);
    }
  }

  &__chart {
    position: relative;
    z-index: 1;

    :deep(.ink-map__toolbar) { display: none; }
  }

  .loading-block {
    position: relative;
    z-index: 1;
    margin: 0;
    border-radius: $radius-lg;
    background: rgba(255, 254, 251, 0.66);
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
  }

  &__poem {
    position: absolute;
    z-index: $z-map-decor;
    font-family: $font-brush;
    line-height: 1.55;
    color: rgba(31, 85, 122, 0.78);
    letter-spacing: 0.14em;
    pointer-events: none;
    text-shadow: 0 1px 8px rgba(255, 255, 255, 0.85);

    &--desk {
      right: 30px;
      bottom: 92px;
      font-size: 26px;
      text-align: right;
      transform: rotate(-8deg);
    }
    &--mobile { display: none; }
  }

  &__sea {
    display: none;
    position: absolute;
    z-index: $z-map-decor;
    writing-mode: vertical-rl;
    font-family: $font-brush;
    color: rgba(31, 85, 122, 0.82);
    text-shadow: 0 1px 8px rgba(255, 255, 255, 0.85);
    pointer-events: none;
  }

  &__compass {
    position: absolute;
    right: 18px;
    top: 16px;
    z-index: $z-map-decor;
    width: 42px;
    height: 42px;
    border-radius: 50%;
    background: rgba(255, 254, 251, 0.85);
    border: 1px solid rgba(31, 85, 122, 0.2);
    display: none;
    place-items: center;
    color: $color-primary-700;
    box-shadow: $shadow-xs;
    pointer-events: none;

    svg { width: 21px; height: 21px; margin-top: 7px; }
    b {
      position: absolute;
      top: 2px;
      font-size: 10px;
      font-weight: 800;
    }
  }

  &__layers {
    position: absolute;
    right: 18px;
    bottom: 18px;
    z-index: 6;
    display: flex;
    background: rgba(255, 254, 251, 0.92);
    border: 1px solid rgba(31, 85, 122, 0.22);
    border-radius: $radius-base;
    overflow: hidden;
    box-shadow: $shadow-xs;
  }

  &__layer {
    padding: 8px 18px;
    font-size: 13px;
    font-weight: 600;
    color: $color-ink-600;

    &.is-active {
      color: #fff;
      background: linear-gradient(140deg, $color-primary-500, $color-primary-700);
    }
  }

  &__explore {
    position: absolute;
    left: 16px;
    bottom: 16px;
    z-index: 6;
    display: none;
    box-shadow: $shadow-base;
  }
}

// ---------- 右栏 ----------
.home-rail {
  display: flex;
  flex-direction: column;
  gap: 16px;

  &__block {
    padding: 18px;
  }

  &__head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin-bottom: 14px;

    h2 {
      font-size: 17.5px;
      font-weight: 800;
      color: $color-ink-900;
      letter-spacing: 0.03em;
    }
    span {
      font-size: 11.5px;
      color: $color-ink-400;
    }
  }

  &__more {
    font-size: 12.5px;
    color: $color-primary-600;

    &:hover {
      color: $color-primary-700;
      text-decoration: underline;
    }
  }
}

// 接口无数据/后端未启动时的轻量空态（右栏卡片内）
// 通过 min-height 与有数据时等高：统计区 = 2 行(23+2+18) + 行距 14 ≈ 100px；动态 = 5 行 36.8 + 4×4 ≈ 200px
.home-rail__empty {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 6px 0;
  text-align: center;
  font-size: 12.5px;
  color: $color-ink-400;
  letter-spacing: 0.06em;

  &--stats {
    min-height: 100px;
  }

  &--news {
    min-height: 200px;
  }
}

.home-cats__empty {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 160px;
  text-align: center;
  font-size: 13px;
  color: $color-ink-400;
  letter-spacing: 0.06em;
}

// 平台数据：桌面纯数字卡（对照原型 齐鲁拾遗3.jpg）
.home-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px 8px;
}

.home-stat {
  text-align: center;

  // 首载骨架：占位与真实数值/标签行高一致，避免数据到达后卡片内容跳动
  &--skeleton {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
  }

  &__value {
    font-size: 19px;
    font-weight: 800;
    color: $color-ink-900;
    line-height: 1.2;
  }

  &__label {
    margin-top: 2px;
    font-size: 11.5px;
    color: $color-ink-500;
    @include ellipsis;
  }
}

.home-news {
  // 显式单列并允许收缩：隐式 auto 列会按 nowrap 标题的最大内容宽度撑出卡片
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 4px;

  li.home-news--skeleton {
    display: flex;
    align-items: center;
    gap: 9px;
    min-width: 0;
    // 与真实 li 的 padding 一致（真实行 = 8px + 13px×1.6 行高 + 8px ≈ 36.8px）
    padding: 8px 4px;
    cursor: default;

    &:hover { background: none; }
  }

  li {
    display: flex;
    align-items: center;
    gap: 9px;
    min-width: 0;
    padding: 8px 4px;
    border-radius: $radius-sm;
    transition: background-color $transition-base;
    cursor: pointer;

    &:hover { background: $color-primary-50; }
  }

  &__dot {
    flex-shrink: 0;
    width: 8px;
    height: 8px;
    border-radius: 50%;
  }
  &__title {
    flex: 1;
    min-width: 0;
    font-size: 13px;
    color: $color-ink-700;
    @include ellipsis;
  }
  &__date {
    flex-shrink: 0;
    font-size: 11.5px;
    color: $color-ink-400;

    &--short { display: none; }
  }
}

.dot--primary { background: $color-primary-500; }
.dot--cinnabar { background: $color-cinnabar-500; }
.dot--jade { background: $color-jade-500; }
.dot--ochre { background: $color-ochre-500; }

// AI 横幅
.home-ai {
  position: relative;
  padding: 20px 18px;
  border-radius: $radius-lg;
  overflow: hidden;
  background: linear-gradient(125deg, #e8f1f8 0%, #dcebf6 55%, #eaf4f1 100%);
  border: 1px solid rgba(31, 85, 122, 0.14);
  transition: transform $transition-base, box-shadow $transition-base;

  &:hover {
    transform: translateY(-3px);
    box-shadow: $shadow-base;
  }

  &__text {
    position: relative;
    z-index: 1;

    h2 {
      font-size: 19px;
      font-weight: 800;
      color: $color-primary-800;
    }
    p {
      margin-top: 6px;
      font-size: 12.5px;
      color: $color-ink-600;
      max-width: 70%;
    }
  }

  &__btn {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    margin-top: 14px;
    padding: 8px 18px;
    border-radius: $radius-pill;
    font-size: 13.5px;
    font-weight: 600;
    color: #fff;
    background: linear-gradient(140deg, $color-primary-500, $color-primary-700);
    box-shadow: 0 6px 16px rgba(31, 85, 122, 0.28);
  }

  &__robot {
    position: absolute;
    right: 6px;
    bottom: 4px;
    width: 104px;
    height: 104px;
    opacity: 0.96;
  }
}

// ---------- 条目分区 ----------
.home-strip {
  margin-top: 22px;
  padding: 20px 22px 24px;

  &__head {
    display: flex;
    // flex-end 让 tab 按钮沉到 head 底边，下划线准确压在 border 分隔线上
    align-items: flex-end;
    gap: 22px;
    border-bottom: $border-light;
    padding-bottom: 12px;
  }

  // 文字 Tab + 激活蓝色下划线（非胶囊，对照原型 齐鲁拾遗3.jpg）
  &__tabs {
    border-bottom: none;
    gap: 26px;
    flex-wrap: wrap;
    overflow: visible;

    :deep(.ink-tabs__item) {
      padding: 4px 2px 12px;
      font-size: 16px;
      font-weight: 600;
      color: $color-ink-500;

      &::after {
        left: 50%;
        right: auto;
        width: 72%;
        bottom: -12px;
        height: 3px;
        border-radius: 2px;
        background: $color-primary-600;
        transform: translateX(-50%) scaleX(0);
      }
      &:hover { color: $color-primary-600; }
      &.is-active {
        color: $color-primary-700;
        &::after { transform: translateX(-50%) scaleX(1); }
      }
    }
  }

  &__more {
    flex-shrink: 0;
    margin-left: auto;
    display: inline-flex;
    align-items: center;
    gap: 2px;
    font-size: $fs-sm;
    color: $color-primary-600;
    transition: gap $transition-base, color $transition-base;

    &:hover {
      gap: 5px;
      color: $color-primary-700;
    }
  }

  &__grid {
    margin-top: 18px;
    display: grid;
    // C5：各断点列数均由装修树注入变量，fallback 与改造前硬编码逐项相同
    grid-template-columns: repeat(var(--strip-cols, 6), minmax(0, 1fr));
    gap: 16px;
  }
}

// ---------- 响应式 ----------
@media (max-width: 1360px) {
  .home-board__grid {
    grid-template-columns: 236px minmax(0, 1fr) 272px;
  }
  .home-strip__grid {
    grid-template-columns: repeat(var(--strip-cols-xl, 3), minmax(0, 1fr));
  }
}

@media (max-width: 1180px) {
  .home-board__grid {
    grid-template-columns: 220px minmax(0, 1fr);
  }
  .home-rail {
    grid-column: 1 / -1;
    flex-direction: row;
    flex-wrap: wrap;
  }
  .home-rail__block {
    flex: 1 1 280px;
  }
  .home-ai {
    flex: 1 1 100%;
  }
}

@media (max-width: 860px) {
  .home-hero {
    min-height: 0;
    margin-top: 0;
    padding-top: 0;

    &__inner { padding: 26px 16px 34px; }
    &__title { font-size: 46px; gap: 10px; }
    &__slogan { font-size: 16.5px; margin-top: 10px; }
    &__dot { margin-inline: 5px; }
    &__sub {
      font-size: 10.5px;
      letter-spacing: 0;
      line-height: 1.8;
    }
    &__poem { display: none; }
  }

  .home-cats {
    margin-top: -22px;
    display: flex;
    gap: 10px;
    overflow-x: auto;
    padding-bottom: 8px;
    scroll-snap-type: x mandatory;
    -webkit-overflow-scrolling: touch;

    &::-webkit-scrollbar { display: none; }

    &__item {
      flex: 0 0 118px;
      scroll-snap-align: start;
    }
    &__cover { height: 78px; }
    &__name { font-size: 13.5px; }
    &__desc {
      font-size: 10.5px;
      white-space: normal;
      line-height: 1.5;
      min-height: 31px;
    }
  }

  // 手机版1 原型：筛选面板隐藏，地图卡 + 数据/动态右栏双列，AI 横幅通栏
  .home-board {
    margin-top: 16px;
  }
  .home-board__grid {
    grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr);
    gap: 10px;
    align-items: stretch;
  }
  .home-filter { display: none; }
  .home-map {
    min-height: 260px;
    grid-row: span 2;

    &__poem--desk { display: none; }
    &__poem--mobile {
      display: block;
      left: 10px;
      top: 9px;
      font-size: 15px;
      line-height: 1.5;
      letter-spacing: 0.08em;
      text-align: left;
    }
    &__sea {
      display: block;
      right: 2%;
      top: 52%;
      font-size: 17px;
      letter-spacing: 0.22em;
    }
    &__compass {
      display: grid;
      width: 34px;
      height: 34px;
      right: 10px;
      top: 10px;
      background: linear-gradient(150deg, #2f6f96, #1f557a 70%, #163d5a);
      border: 1.5px solid rgba(255, 255, 255, 0.75);
      color: #fff;
      box-shadow: 0 3px 8px rgba(31, 85, 122, 0.35), inset 0 1px 2px rgba(255, 255, 255, 0.45);

      b { color: #fff; }
      svg { width: 17px; height: 17px; }
    }
    &__layers { display: none; }
    &__explore {
      display: inline-flex;
      padding: 7px 13px;
      font-size: 12.5px;
      left: 10px;
      bottom: 10px;
    }
  }

  .home-rail {
    display: contents;

    &__block {
      width: 100%;
      max-width: 100%;
      min-width: 0;
      box-sizing: border-box;
      padding: 10px 9px;
    }
    &__head {
      margin-bottom: 8px;
      gap: 6px;
      min-width: 0;

      h2 { font-size: 13.5px; white-space: nowrap; flex: none; }
      span { display: none; }
    }
    &__more { font-size: 10.5px; white-space: nowrap; }
  }
  .home-stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px 4px;
  }
  .home-stat {
    &__value { font-size: 14.5px; }
    &__label { font-size: 10px; }
  }
  .home-news {
    gap: 0;
    min-width: 0;

    li { gap: 5px; padding: 5px 0; min-width: 0; }
    &__dot { width: 6px; height: 6px; }
    &__title { font-size: 11px; min-width: 0; }
    &__date { font-size: 10px; }
    &__date--full { display: none; }
    &__date--short { display: inline; }
  }
  .home-ai {
    grid-column: 1 / -1;
    min-height: 118px;
    padding: 16px 14px;

    &__robot { width: 84px; height: 84px; }
  }

  // 条目流：移动三卡均分铺满（对照手机版1 原型）
  .home-strip {
    padding: 14px 10px 18px;

    &__head { gap: 8px; padding-bottom: 10px; }
    &__tabs {
      flex: 1 1 auto;
      min-width: 0;
      flex-wrap: nowrap;
      gap: 18px;
      overflow-x: auto;

      &::-webkit-scrollbar { display: none; }

      :deep(.ink-tabs__item) {
        font-size: 13.5px;
        padding: 4px 2px 10px;
        white-space: nowrap;

        &::after { bottom: -10px; }
      }
    }
    &__more { font-size: 11.5px; white-space: nowrap; }
    &__grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;

      > :nth-child(n + 4) { display: none; }
    }
  }
}
</style>