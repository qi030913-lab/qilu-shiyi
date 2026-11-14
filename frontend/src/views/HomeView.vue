<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useRouter } from 'vue-router'
import { useEntryStore } from '@/stores/entry'
import { useMapStore } from '@/stores/map'
import { getPlatformStats, getLatestNews } from '@/api/stats'
import { getRegionStats, getRegions, type RegionStat } from '@/api/region'
import { listEntries } from '@/api/entry'
import { listWorks } from '@/api/work'
import { categorySubtitles } from '@/constants/labels'
import InkMap from '@/components/maps/InkMap/InkMap.vue'
import InkTabs, { type TabItem } from '@/components/ink/InkTabs.vue'
import InkButton from '@/components/ink/InkButton.vue'
import InkIcon from '@/components/common/InkIcon.vue'
import EntryCard from '@/components/common/EntryCard.vue'
import WorkCard from '@/components/common/WorkCard.vue'
import CategoryCover from '@/components/common/CategoryCover.vue'
import LoadingBlock from '@/components/ink/LoadingBlock.vue'
import EmptyState from '@/components/ink/EmptyState.vue'
import type { MapMarker } from '@/components/maps/InkMap/layers/scatter'
import type { NewsItem, PlatformStat, Region, Work } from '@/types'

const router = useRouter()
const entryStore = useEntryStore()
const mapStore = useMapStore()
const { categories, list, loading } = storeToRefs(entryStore)

// ---- 地图预览数据 ----
const mapLoading = ref(true)
const regionStats = ref<RegionStat[]>([])
const markers = ref<MapMarker[]>([])

// ---- 右栏数据 ----
const stats = ref<PlatformStat[]>([])
const news = ref<NewsItem[]>([])
const cities = ref<Region[]>([])

// ---- 条目分区 Tab ----
const homeTab = ref('featured')
const stripTabs: TabItem[] = [
  { key: 'featured', label: '精选条目' },
  { key: 'latest', label: '最新发布' },
  { key: 'hot', label: '热门推荐' },
  { key: 'works', label: '学生佳作' },
]
const works = ref<Work[]>([])
const worksLoading = ref(false)

// ---- 左侧检索面板 ----
const cityAdcode = ref('')
const statusKey = ref('all')
const topic = ref('')
const source = ref('')
const statusChips = [
  { key: 'all', label: '全部' },
  { key: 'published', label: '发布' },
  { key: 'featured', label: '精选' },
  { key: 'continuation', label: '续写' },
]
const topicChips = ['黄河文化', '运河文化', '红色文化']
const sourceChips = ['课程', '书院', '社会']
const filterTab = ref('entry')

const statIcons: Record<string, string> = {
  entries: 'book',
  cities: 'mapPin',
  students: 'users',
  courses: 'layers',
  exhibitions: 'school',
  views: 'eye',
}

const dotClass: Record<string, string> = {
  primary: 'dot--primary',
  cinnabar: 'dot--cinnabar',
  jade: 'dot--jade',
  ochre: 'dot--ochre',
}

const showEntries = computed(() => homeTab.value !== 'works')

onMounted(async () => {
  mapStore.reset()
  await Promise.all([
    entryStore.fetchCategories(),
    entryStore.fetchList({ page: 1, pageSize: 6, status: 'featured' }),
    loadMapData(),
    loadRailData(),
  ])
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
  if (key === 'works') {
    if (!works.value.length) {
      worksLoading.value = true
      try {
        const page = await listWorks({ page: 1, pageSize: 6 })
        works.value = page.items
      } finally {
        worksLoading.value = false
      }
    }
    return
  }
  const params =
    key === 'featured'
      ? { page: 1, pageSize: 6, status: 'featured' as const }
      : key === 'hot'
        ? { page: 1, pageSize: 6, order: 'hot' as const }
        : { page: 1, pageSize: 6 }
  await entryStore.fetchList(params)
}

function searchEntries() {
  const query: Record<string, string> = {}
  if (cityAdcode.value) query.adcode = cityAdcode.value
  if (statusKey.value !== 'all') query.status = statusKey.value
  if (topic.value) query.tag = topic.value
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
  <div class="home">
    <!-- ============ 水墨山水 Hero ============ -->
    <section class="home-hero">
      <svg class="home-hero__mountains" viewBox="0 0 1440 420" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <filter id="hero-mist" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="14" />
          </filter>
          <linearGradient id="hero-ridge" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="rgba(31,85,122,0.18)" />
            <stop offset="100%" stop-color="rgba(16,42,61,0.30)" />
          </linearGradient>
          <!-- 宣纸颗粒：与 CategoryCover 同参数，保持全站纹理语言一致 -->
          <filter id="hero-grain" x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="noise" />
            <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0.1  0 0 0 0 0.16  0 0 0 0 0.2  0 0 0 0.5 0" result="grain" />
            <feComposite in="grain" in2="SourceGraphic" operator="in" />
          </filter>
        </defs>
        <!-- 日轮与光晕 -->
        <circle cx="1180" cy="92" r="58" fill="rgba(217,177,119,0.16)" />
        <circle cx="1180" cy="92" r="38" fill="rgba(217,177,119,0.38)" />
        <!-- 最远峰：淡墨密峰，托起中轴山势 -->
        <path
          d="M0 268 L70 226 L130 252 L200 196 L260 240 L330 158 L400 226 L470 142 L540 214 L610 168 L680 236 L760 176 L840 232 L920 190 L1000 244 L1080 200 L1160 246 L1240 206 L1320 244 L1440 214 L1440 420 L0 420 Z"
          fill="rgba(47,109,150,0.10)"
        />
        <!-- 中景山 -->
        <path
          d="M0 300 L120 210 L210 268 L330 150 L460 252 L580 178 L720 270 L860 170 L980 250 L1100 190 L1240 262 L1360 205 L1440 248 L1440 420 L0 420 Z"
          fill="rgba(47,109,150,0.16)"
        />
        <!-- 流云：高斯模糊的暖白横带，卡在山谷间 -->
        <g filter="url(#hero-mist)" fill="rgba(253,251,245,0.62)">
          <ellipse cx="430" cy="252" rx="260" ry="20" />
          <ellipse cx="980" cy="278" rx="300" ry="18" />
        </g>
        <!-- 近景山脊 -->
        <path
          d="M0 340 L150 268 L300 320 L470 240 L640 322 L820 252 L990 318 L1180 258 L1320 314 L1440 280 L1440 420 L0 420 Z"
          fill="url(#hero-ridge)"
        />
        <!-- 山亭：两层飞檐剪影，落在右侧近脊上（呼应原型海面亭台） -->
        <g fill="rgba(16,42,61,0.34)">
          <path d="M1058 268 L1092 246 L1126 268 L1118 272 L1066 272 Z" />
          <rect x="1078" y="272" width="28" height="20" />
          <path d="M1046 294 L1092 274 L1138 294 L1128 299 L1056 299 Z" />
          <rect x="1070" y="299" width="44" height="26" />
          <rect x="1064" y="325" width="56" height="6" rx="2" />
        </g>
        <!-- 前景浓脊 -->
        <path
          d="M0 380 L180 332 L380 368 L560 320 L760 372 L980 330 L1200 372 L1440 336 L1440 420 L0 420 Z"
          fill="rgba(22,56,80,0.24)"
        />
        <!-- 水纹：右下三笔淡墨横线 -->
        <g stroke="rgba(31,85,122,0.30)" stroke-width="2" stroke-linecap="round" fill="none">
          <path d="M1180 384 Q1230 378 1280 384 T1380 384" />
          <path d="M1210 398 Q1255 393 1300 398 T1400 398" />
          <path d="M1240 411 Q1280 407 1320 411 T1410 411" />
        </g>
        <!-- 纸面颗粒覆膜：低透明度，不压题字 -->
        <rect width="1440" height="420" filter="url(#hero-grain)" opacity="0.12" />
      </svg>
      <div class="home-hero__inner container">
        <p class="home-hero__poem">从山到海<br />从历史到生活<br />这里是齐鲁<br />也是我们的家乡</p>
        <h1 class="home-hero__title brush-title">
          齐鲁拾遗
          <span class="home-hero__seal">拾遗</span>
        </h1>
        <p class="home-hero__slogan song-text">让民间的声音，被看见 · 让齐鲁的故事，被续写</p>
        <p class="home-hero__sub">—— 人工智能 + 在地化 + 共建式 · 齐鲁乡土活态文化数字中枢 ——</p>
        <div class="home-hero__actions">
          <RouterLink to="/map">
            <InkButton size="lg"><InkIcon name="map" :size="18" /> 探索水墨地图</InkButton>
          </RouterLink>
          <RouterLink to="/entries">
            <InkButton variant="outline" size="lg">浏览文化条目</InkButton>
          </RouterLink>
        </div>
      </div>
    </section>

    <!-- ============ 七大分类卡 ============ -->
    <section class="container home-cats">
      <RouterLink
        v-for="cat in categories"
        :key="cat.key"
        :to="`/entries?categoryKey=${cat.key}`"
        class="home-cats__item card hover-lift"
      >
        <CategoryCover :category-key="cat.key" height="92px" :show-glyph="false">
          <span class="home-cats__glyph brush-title">{{ cat.label.charAt(0) }}</span>
        </CategoryCover>
        <div class="home-cats__text">
          <p class="home-cats__label">{{ cat.label }}</p>
          <p class="home-cats__sub">{{ categorySubtitles[cat.key] }}</p>
        </div>
      </RouterLink>
    </section>

    <!-- ============ 三栏看板：检索 / 地图 / 数据 ============ -->
    <section class="container home-board">
      <!-- 左：条目检索 -->
      <aside class="home-filter card">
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
          <select v-model="cityAdcode" class="home-filter__select">
            <option value="">山东省</option>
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
              :key="t"
              class="mini-chip"
              :class="{ 'is-active': topic === t }"
              @click="pickChip('topic', t)"
            >
              {{ t }}
            </button>
          </div>
        </div>

        <div class="home-filter__group">
          <p class="home-filter__name"><InkIcon name="users" :size="15" /> 按供稿</p>
          <div class="home-filter__chips">
            <button
              v-for="s in sourceChips"
              :key="s"
              class="mini-chip"
              :class="{ 'is-active': source === s }"
              @click="pickChip('source', s)"
            >
              {{ s }}
            </button>
          </div>
        </div>

        <InkButton block @click="searchEntries">
          <InkIcon name="search" :size="16" /> 搜索条目
        </InkButton>
      </aside>

      <!-- 中：水墨地图预览 -->
      <div class="home-map card">
        <LoadingBlock v-if="mapLoading" text="正在铺陈水墨地图…" />
        <template v-else>
          <InkMap :markers="markers" :region-stats="regionStats" :height="560" :show-decor="true" />
          <RouterLink to="/map" class="home-map__cta">
            <InkIcon name="location" :size="16" /> 探索齐鲁地图 <InkIcon name="arrowRight" :size="16" />
          </RouterLink>
        </template>
      </div>

      <!-- 右：平台数据 + 最新动态 + AI 横幅 -->
      <aside class="home-rail">
        <div class="card home-rail__block">
          <div class="home-rail__head">
            <h2>平台数据</h2>
            <span>共建 · 共享 · 共成长</span>
          </div>
          <div class="home-rail__stats">
            <div v-for="s in stats" :key="s.key" class="rail-stat">
              <span class="rail-stat__icon"><InkIcon :name="statIcons[s.key] ?? 'book'" :size="20" /></span>
              <div>
                <p class="rail-stat__value">{{ s.value }}</p>
                <p class="rail-stat__label">{{ s.label }}</p>
              </div>
            </div>
          </div>
        </div>

        <div class="card home-rail__block">
          <div class="home-rail__head">
            <h2>最新动态</h2>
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

        <RouterLink to="/ai" class="home-ai card hover-lift">
          <div class="home-ai__text">
            <h2>AI 让家乡故事会说话</h2>
            <p>对话齐鲁文化，开启你的探索之旅</p>
            <span class="home-ai__btn"><InkIcon name="spark" :size="15" /> 立即体验 <InkIcon name="arrowRight" :size="14" /></span>
          </div>
          <span class="home-ai__robot"><InkIcon name="chat" :size="46" /></span>
        </RouterLink>
      </aside>
    </section>

    <!-- ============ 条目分区 ============ -->
    <section class="container home-strip">
      <div class="home-strip__head">
        <InkTabs :model-value="homeTab" :tabs="stripTabs" @change="switchTab" />
        <RouterLink :to="homeTab === 'works' ? '/works' : '/entries'" class="home-strip__more">
          查看更多 <InkIcon name="arrowRight" :size="14" />
        </RouterLink>
      </div>

      <LoadingBlock v-if="loading || worksLoading" text="加载中…" />
      <div v-else-if="showEntries && list.items.length" class="home-strip__grid">
        <EntryCard v-for="entry in list.items" :key="entry.id" :entry="entry" />
      </div>
      <div v-else-if="!showEntries && works.length" class="home-strip__grid">
        <WorkCard v-for="work in works" :key="work.id" :work="work" />
      </div>
      <EmptyState
        v-else
        :text="showEntries ? '暂无精选条目' : '暂无学生佳作'"
        hint="切换上方标签或稍后再来看看"
      />
    </section>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

// ---------- Hero ----------
.home-hero {
  position: relative;
  overflow: hidden;
  padding: $sp-16 0 $sp-12;
  text-align: center;
  background:
    radial-gradient(1000px 360px at 50% -100px, rgba(125, 170, 200, 0.4), transparent),
    linear-gradient(180deg, $color-primary-50 0%, $color-paper-100 88%);

  &__mountains {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }

  &__inner {
    position: relative;
    z-index: 1;
  }

  &__poem {
    position: absolute;
    right: $sp-8;
    top: 0;
    text-align: left;
    font-family: $font-brush;
    font-size: $fs-lg;
    line-height: 1.9;
    color: $color-primary-700;
    opacity: 0.75;
  }

  &__title {
    font-size: 64px;
    color: $color-ink-900;
    letter-spacing: 0.12em;
    display: inline-flex;
    align-items: flex-start;
    gap: $sp-3;
  }

  &__seal {
    align-self: flex-start;
    margin-top: 8px;
    padding: 3px 6px;
    font-size: $fs-sm;
    font-family: $font-sans;
    letter-spacing: 0.1em;
    color: #fff;
    background: $color-cinnabar-500;
    border-radius: 4px;
    transform: rotate(-4deg);
  }

  &__slogan {
    margin-top: $sp-4;
    font-size: $fs-xl;
    color: $color-ink-800;
    letter-spacing: 0.08em;
  }

  &__sub {
    margin-top: $sp-3;
    font-size: $fs-base;
    color: $color-ink-500;
    letter-spacing: 0.05em;
  }

  &__actions {
    margin-top: $sp-8;
    display: flex;
    justify-content: center;
    gap: $sp-4;
    flex-wrap: wrap;
  }
}

// ---------- 分类卡 ----------
.home-cats {
  margin-top: -$sp-10;
  position: relative;
  z-index: 2;
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: $sp-3;

  &__item {
    padding: 0;
    overflow: hidden;
  }

  &__glyph {
    font-size: 38px;
    color: rgba(255, 254, 251, 0.92);
    text-shadow: 0 2px 8px rgba(16, 42, 61, 0.3);
  }

  &__text {
    padding: $sp-3;
    text-align: center;
  }

  &__label {
    font-size: $fs-md;
    font-weight: 600;
    color: $color-ink-900;
  }

  &__sub {
    margin-top: 2px;
    font-size: $fs-xs;
    color: $color-ink-500;
    @include ellipsis;
  }
}

// ---------- 三栏看板 ----------
.home-board {
  margin-top: $sp-8;
  display: grid;
  grid-template-columns: 248px minmax(0, 1fr) 308px;
  gap: $sp-5;
  align-items: start;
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
  padding: 0;
  overflow: hidden;
  position: relative;

  &__cta {
    position: absolute;
    left: $sp-5;
    bottom: $sp-5;
    z-index: 3;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 10px 20px;
    border-radius: $radius-pill;
    font-size: $fs-sm;
    font-weight: 600;
    color: #fff;
    background: linear-gradient(135deg, $color-primary-500, $color-primary-700);
    box-shadow: $shadow-base;
    transition: transform $transition-base;

    &:hover {
      transform: translateY(-2px);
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

  &__stats {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: $sp-3;
  }
}

.rail-stat {
  display: flex;
  align-items: center;
  gap: $sp-2;

  &__icon {
    flex-shrink: 0;
    width: 38px;
    height: 38px;
    border-radius: $radius-base;
    @include flex-center;
    color: $color-primary-600;
    background: rgba(47, 109, 150, 0.1);
  }

  &__value {
    font-size: $fs-lg;
    font-weight: 700;
    color: $color-primary-700;
    font-family: $font-song;
    line-height: 1.2;
  }

  &__label {
    font-size: $fs-xs;
    color: $color-ink-500;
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
    width: 8px;
    height: 8px;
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

.home-ai {
  position: relative;
  padding: $sp-5;
  overflow: hidden;
  background: linear-gradient(120deg, $color-primary-600, $color-primary-800);
  border: none;

  &__text {
    position: relative;
    z-index: 1;
    h2 {
      font-size: $fs-lg;
      color: #fff;
      margin-bottom: $sp-2;
    }
    p {
      font-size: $fs-sm;
      color: rgba(255, 255, 255, 0.78);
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
    color: $color-primary-700;
    background: rgba(255, 254, 251, 0.94);
  }

  &__robot {
    position: absolute;
    right: $sp-4;
    bottom: $sp-4;
    color: rgba(255, 255, 255, 0.25);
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
    grid-template-columns: repeat(3, 1fr);
    gap: $sp-5;
  }
}

// ---------- 响应式 ----------
@include respond-to(lg) {
  .home-hero__poem {
    display: none;
  }
  .home-cats {
    grid-template-columns: repeat(4, 1fr);
    margin-top: -$sp-8;
  }
  .home-board {
    grid-template-columns: 1fr;
  }
  .home-filter {
    position: static;
  }
  .home-strip__grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

@include respond-to(md) {
  .home-hero {
    padding: $sp-12 0 $sp-10;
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
      flex: 0 0 148px;
    }
  }
  .home-rail__stats {
    grid-template-columns: repeat(3, 1fr);
  }
  .home-strip__grid {
    grid-template-columns: 1fr;
  }
}
</style>
