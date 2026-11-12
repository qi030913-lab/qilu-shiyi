<script setup lang="ts">
// 文化地图（原型 PC2 / M2）：三级下钻 + 级联选择器 + 地区名片 + 辖区 rail + 附近条目
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import PageHero from '@/components/ink/PageHero.vue'
import InkTabs, { type TabItem } from '@/components/ink/InkTabs.vue'
import InkMap from '@/components/maps/InkMap/InkMap.vue'
import LoadingBlock from '@/components/ink/LoadingBlock.vue'
import InkIcon from '@/components/common/InkIcon.vue'
import CategoryCover from '@/components/common/CategoryCover.vue'
import { getRegionDetailStats, getRegionStats, type RegionStat } from '@/api/region'
import { getRegions } from '@/api/region'
import { listEntries } from '@/api/entry'
import { useCommonStore } from '@/stores/common'
import { useMapStore, type MapMode } from '@/stores/map'
import { formatCount } from '@/utils/format'
import type { EntrySummary, Region } from '@/types'
import type { MapMarker } from '@/components/maps/InkMap/layers/scatter'

const router = useRouter()
const common = useCommonStore()
const mapStore = useMapStore()

const loading = ref(true)
const mode = ref<MapMode>('bubble')
const regionStats = ref<RegionStat[]>([])
const districtStats = ref<RegionStat[]>([])
const markers = ref<MapMarker[]>([])
const allEntries = ref<EntrySummary[]>([])
const cities = ref<Region[]>([])

const modeTabs: TabItem[] = [
  { key: 'bubble', label: '密度气泡' },
  { key: 'scatter', label: '条目标记' },
  { key: 'region', label: '区域填充' },
]

// 16 地市一句话名片（原型地区卡的“泉城济南·泉涌千年”口径）
const cityTaglines: Record<number, string> = {
  370100: '泉城济南 · 泉涌千年',
  370200: '帆都青岛 · 碧海红瓦',
  370300: '齐都淄博 · 窑火瓷韵',
  370400: '江北水乡 · 运河古城',
  370500: '黄河入海 · 生态东营',
  370600: '仙境烟台 · 苹果之乡',
  370700: '鸢都潍坊 · 风筝故里',
  370800: '圣城济宁 · 运河通衢',
  370900: '国泰民安 · 泰山巍巍',
  371000: '滨海威海 · 刘公观澜',
  371100: '日出先照 · 东方太阳城',
  371300: '红色沂蒙 · 书圣故里',
  371400: '九达天衢 · 神京门户',
  371500: '江北水城 · 运河聊城',
  371600: '黄河之洲 · 生态滨州',
  371700: '牡丹之都 · 好汉菏泽',
}

// 移动端压缩地图高度，保证 390px 视口下一屏可见工具栏与地图主体
const mobileQuery = window.matchMedia('(max-width: 768px)')
const isMobile = ref(mobileQuery.matches)
const onScreenChange = (e: MediaQueryListEvent) => (isMobile.value = e.matches)

const currentCrumb = computed(() => mapStore.breadcrumb[mapStore.breadcrumb.length - 1])
const cityAdcode = computed(() =>
  mapStore.level === 'province' ? 0 : Number(String(mapStore.currentAdcode).slice(0, 4) + '00'),
)

// 级联选择器与 store 双向同步（地图内点击下钻时选择器跟随）
const citySelected = computed({
  get: () => (mapStore.level === 'province' ? 0 : cityAdcode.value),
  set: (adcode: number) => selectCity(adcode),
})
const districtSelected = computed({
  get: () => (mapStore.level === 'district' ? mapStore.currentAdcode : 0),
  set: (adcode: number) => selectDistrict(adcode),
})

// 当前视野内条目：省级为全部，市/区级按 adcode 前缀过滤
const scopedEntries = computed(() => {
  if (mapStore.level === 'province') return allEntries.value
  const prefix = String(cityAdcode.value).slice(0, 4)
  return allEntries.value.filter((e) => String(e.adcode).startsWith(prefix))
})

const cardStats = computed(() => {
  const list = scopedEntries.value
  return [
    { label: '文化条目', value: formatCount(list.length), icon: 'book' },
    { label: '累计浏览', value: formatCount(list.reduce((s, e) => s + e.viewCount, 0)), icon: 'eye' },
    { label: '累计点赞', value: formatCount(list.reduce((s, e) => s + e.likeCount, 0)), icon: 'heart' },
    {
      label: '精选条目',
      value: formatCount(list.filter((e) => e.status === 'featured').length),
      icon: 'star',
    },
  ]
})

const regionTagline = computed(() =>
  mapStore.level === 'province'
    ? '一图览齐鲁 · 拾遗见山河'
    : cityTaglines[cityAdcode.value] ?? currentCrumb.value.name,
)

const regionDescription = computed(() => {
  if (mapStore.level === 'province') {
    return '齐鲁大地，孔孟之乡、礼仪之邦。平台以水墨交互地图汇聚山东 16 地市的岁时礼俗、老家味道、街头巷尾与民间信仰，让乡土文化可看、可寻、可续写。'
  }
  const cats = [...new Set(scopedEntries.value.map((e) => e.categoryLabel))].slice(0, 4)
  const catText = cats.length ? `，涵盖${cats.join('、')}等门类` : ''
  return `${currentCrumb.value.name}位于齐鲁大地，平台已在此收录 ${scopedEntries.value.length} 条文化条目${catText}，跟随田野足迹走进这里的乡土记忆。`
})

const nearbyEntries = computed(() =>
  [...scopedEntries.value].sort((a, b) => b.viewCount - a.viewCount).slice(0, 5),
)

onMounted(async () => {
  // 每次进入地图页回到省级，避免其他页面留下的下钻状态
  mapStore.reset()
  try {
    const [stats, entryPage, regions] = await Promise.all([
      getRegionStats(),
      listEntries({ page: 1, pageSize: 100 }),
      getRegions(370000),
    ])
    regionStats.value = stats
    allEntries.value = entryPage.items
    cities.value = regions.filter((r) => r.level === 'city')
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

// 下钻到市/区后拉取辖区统计，驱动“辖区一览”与区县选择器
watch(
  () => mapStore.currentAdcode,
  async (adcode) => {
    if (mapStore.level === 'province') {
      districtStats.value = []
      return
    }
    const city = Number(String(adcode).slice(0, 4) + '00')
    districtStats.value = await getRegionDetailStats(city)
  },
)

onMounted(() => mobileQuery.addEventListener('change', onScreenChange))
onUnmounted(() => mobileQuery.removeEventListener('change', onScreenChange))

function selectCity(adcode: number) {
  if (!adcode) {
    mapStore.reset()
    return
  }
  const city = cities.value.find((c) => c.adcode === adcode)
  if (!city) return
  mapStore.reset()
  mapStore.drillTo(city.adcode, city.name)
}

function selectDistrict(adcode: number) {
  if (!adcode || mapStore.level === 'province') return
  const target = districtStats.value.find((d) => d.adcode === adcode)
  if (!target) return
  if (mapStore.level === 'district') mapStore.drillUp('city')
  mapStore.drillTo(target.adcode, target.name)
}

function drillCity(stat: RegionStat) {
  mapStore.reset()
  mapStore.drillTo(stat.adcode, stat.name)
}

async function drillDistrict(stat: RegionStat) {
  if (mapStore.level === 'district') mapStore.drillUp('city')
  mapStore.drillTo(stat.adcode, stat.name)
}

function onMarkerClick(marker: MapMarker) {
  if (marker.id) router.push(`/entries/${marker.id}`)
  else common.showToast(`${marker.name}：${marker.count ?? 0} 条文化条目`, 'info')
}

// 省辖市级联数据：省级用全市统计，市/区级用辖区统计
const railItems = computed(() =>
  mapStore.level === 'province' ? regionStats.value : districtStats.value,
)
</script>

<template>
  <div>
    <PageHero compact title="文化地图" subtitle="一图览尽齐鲁乡土文化 · 点击行政区下钻，点击标记阅读条目" />

    <section class="container map-view">
      <!-- 级联选择器 -->
      <div class="map-view__selectors card">
        <div class="selector">
          <InkIcon name="home" :size="16" />
          <select :value="370000" disabled>
            <option :value="370000">山东省</option>
          </select>
        </div>
        <InkIcon name="arrowRight" :size="15" class="selector-sep" />
        <div class="selector">
          <InkIcon name="school" :size="16" />
          <select v-model.number="citySelected">
            <option :value="0" disabled>选择城市</option>
            <option v-for="c in cities" :key="c.adcode" :value="c.adcode">{{ c.name }}</option>
          </select>
        </div>
        <InkIcon name="arrowRight" :size="15" class="selector-sep" />
        <div class="selector" :class="{ 'is-disabled': mapStore.level === 'province' }">
          <InkIcon name="location" :size="16" />
          <select v-model.number="districtSelected" :disabled="mapStore.level === 'province'">
            <option :value="0" disabled>选择县区</option>
            <option v-for="d in districtStats" :key="d.adcode" :value="d.adcode">{{ d.name }}</option>
          </select>
        </div>
        <button class="selector-reset" @click="mapStore.reset()">
          <InkIcon name="refresh" :size="15" /> 切换城市
        </button>
      </div>

      <div class="map-view__bar">
        <InkTabs :model-value="mode" :tabs="modeTabs" @change="(k) => (mode = k as MapMode)" />
        <p class="map-view__hint">省 → 市 → 区县三级下钻，滚轮缩放，拖拽平移</p>
      </div>

      <LoadingBlock v-if="loading" text="正在铺陈水墨地图…" />
      <InkMap
        v-else
        :mode="mode"
        :markers="markers"
        :region-stats="regionStats"
        :height="isMobile ? 460 : 600"
        @marker-click="onMarkerClick"
      />

      <!-- 地区名片 -->
      <section class="card region-card">
        <CategoryCover
          :category-key="mapStore.level === 'province' ? 'memory' : 'street'"
          height="180px"
          :show-glyph="false"
          class="region-card__cover"
        >
          <span class="region-card__name brush-title">{{ currentCrumb.name }}</span>
          <span class="region-card__tagline">{{ regionTagline }}</span>
        </CategoryCover>
        <div class="region-card__body">
          <h2 class="brush-title">{{ currentCrumb.name }}文化资源分布</h2>
          <p>{{ regionDescription }}</p>
          <div class="region-card__stats">
            <div v-for="s in cardStats" :key="s.label" class="region-stat">
              <InkIcon :name="s.icon" :size="18" />
              <strong>{{ s.value }}</strong>
              <span>{{ s.label }}</span>
            </div>
          </div>
        </div>
      </section>

      <!-- 辖区 + 附近条目 -->
      <div class="map-view__lower">
        <section class="card panel">
          <header class="panel__head">
            <h2>
              <InkIcon name="grid" :size="18" />
              {{ mapStore.level === 'province' ? '地市一览' : '辖区一览' }}
            </h2>
            <span class="panel__sub">共 {{ railItems.length }} 个{{ mapStore.level === 'province' ? '地市' : '区县' }}</span>
          </header>
          <div class="district-rail">
            <button
              v-for="item in railItems"
              :key="item.adcode"
              class="district-chip"
              :class="{ 'is-active': item.adcode === mapStore.currentAdcode }"
              @click="mapStore.level === 'province' ? drillCity(item) : drillDistrict(item)"
            >
              <strong>{{ item.name }}</strong>
              <span>{{ item.entryCount }} 条</span>
            </button>
          </div>
        </section>

        <section class="card panel">
          <header class="panel__head">
            <h2><InkIcon name="compass" :size="18" /> 附近的文化条目</h2>
            <RouterLink to="/entries" class="panel__more">查看更多 <InkIcon name="arrowRight" :size="13" /></RouterLink>
          </header>
          <ol class="nearby-list">
            <li v-for="(e, i) in nearbyEntries" :key="e.id">
              <span class="nearby-list__no">{{ i + 1 }}</span>
              <RouterLink :to="`/entries/${e.id}`" class="nearby-list__link">
                <CategoryCover :category-key="e.categoryKey" height="56px" :show-glyph="false" class="nearby-list__cover">
                  <span class="nearby-list__glyph brush-title">{{ e.categoryLabel.charAt(0) }}</span>
                </CategoryCover>
                <span class="nearby-list__text">
                  <strong>{{ e.title }}</strong>
                  <em>
                    <InkIcon name="location" :size="12" /> {{ e.regionName }}
                    <InkIcon name="eye" :size="12" /> {{ formatCount(e.viewCount) }}
                  </em>
                </span>
              </RouterLink>
            </li>
          </ol>
        </section>
      </div>
    </section>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.map-view {
  padding-bottom: $sp-12;
}

// 级联选择器
.map-view__selectors {
  display: flex;
  align-items: center;
  gap: $sp-3;
  padding: $sp-4;
  margin-bottom: $sp-4;
  flex-wrap: wrap;
}
.selector {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 180px;
  padding: 0 $sp-3;
  border: 1px solid $color-paper-300;
  border-radius: $radius-base;
  background: $color-card;
  color: $color-primary-600;

  select {
    flex: 1;
    padding: 10px 0;
    border: none;
    outline: none;
    background: transparent;
    font-size: $fs-base;
    color: $color-ink-800;
    cursor: pointer;
  }

  &.is-disabled {
    opacity: 0.55;
  }
}
.selector-sep {
  color: $color-ink-400;
}
.selector-reset {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 9px 18px;
  border-radius: $radius-pill;
  font-size: $fs-sm;
  color: $color-primary-700;
  background: $color-primary-50;
  white-space: nowrap;
  &:hover {
    background: $color-primary-100;
  }
}

.map-view__bar {
  @include flex-between;
  gap: $sp-4;
  margin-bottom: $sp-4;
  flex-wrap: wrap;
}
.map-view__hint {
  font-size: $fs-sm;
  color: $color-ink-500;
}

// 地区名片
.region-card {
  display: grid;
  grid-template-columns: 320px minmax(0, 1fr);
  margin-top: $sp-5;
  padding: 0;
  overflow: hidden;

  &__cover {
    position: relative;
    border-radius: 0;
  }
  &__name {
    position: absolute;
    left: $sp-5;
    bottom: 38px;
    font-size: $fs-3xl;
    color: rgba(255, 254, 251, 0.95);
    text-shadow: 0 2px 10px rgba(16, 42, 61, 0.4);
  }
  &__tagline {
    position: absolute;
    left: $sp-5;
    bottom: $sp-4;
    font-size: $fs-sm;
    color: rgba(255, 254, 251, 0.85);
    letter-spacing: 0.08em;
  }

  &__body {
    padding: $sp-6;
    h2 {
      font-size: $fs-xl;
      color: $color-primary-800;
      margin-bottom: $sp-3;
    }
    p {
      font-size: $fs-sm;
      line-height: 1.9;
      color: $color-ink-600;
    }
  }

  &__stats {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: $sp-4;
    margin-top: $sp-5;
  }
}

.region-stat {
  padding: $sp-4;
  border-radius: $radius-base;
  background: $color-paper-100;
  text-align: center;
  color: $color-primary-600;

  strong {
    display: block;
    margin: 6px 0 2px;
    font-size: $fs-xl;
    font-family: $font-song;
    color: $color-primary-700;
  }
  span {
    font-size: $fs-xs;
    color: $color-ink-500;
  }
}

// 下部两栏
.map-view__lower {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: $sp-5;
  margin-top: $sp-5;
  align-items: start;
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
    }
  }
  &__sub {
    font-size: $fs-xs;
    color: $color-ink-400;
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

.district-rail {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: $sp-3;
}
.district-chip {
  padding: $sp-3;
  border-radius: $radius-base;
  border: 1px solid $color-paper-300;
  background: $color-card;
  text-align: center;
  transition: all $transition-base;

  strong {
    display: block;
    font-size: $fs-sm;
    color: $color-ink-800;
  }
  span {
    font-size: 11px;
    color: $color-ink-400;
  }
  &:hover {
    border-color: $color-primary-300;
    background: $color-primary-50;
  }
  &.is-active {
    border-color: transparent;
    background: linear-gradient(135deg, $color-primary-500, $color-primary-700);
    strong,
    span {
      color: #fff;
    }
  }
}

.nearby-list {
  li {
    border-bottom: 1px dashed $color-paper-300;
    &:last-child {
      border-bottom: none;
    }
  }
  &__no {
    display: inline-block;
    width: 22px;
    font-size: $fs-md;
    font-family: $font-song;
    font-weight: 700;
    color: $color-primary-300;
    vertical-align: top;
    line-height: 56px;
  }
  &__link {
    display: inline-flex;
    gap: $sp-3;
    width: calc(100% - 26px);
    padding: $sp-2 0;
    vertical-align: top;
  }
  &__cover {
    width: 84px;
    min-width: 84px;
    border-radius: $radius-base;
    overflow: hidden;
  }
  &__glyph {
    font-size: $fs-lg;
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
      display: flex;
      align-items: center;
      gap: 4px;
      margin-top: 6px;
      font-style: normal;
      font-size: 11px;
      color: $color-ink-400;
      svg + svg {
        margin-left: 8px;
      }
    }
  }
}

@include respond-to(lg) {
  .region-card {
    grid-template-columns: 1fr;
  }
  .map-view__lower {
    grid-template-columns: 1fr;
  }
  .district-rail {
    grid-template-columns: repeat(3, 1fr);
  }
}

@include respond-to(md) {
  .map-view__selectors {
    flex-direction: column;
    align-items: stretch;
    .selector {
      width: 100%;
    }
    .selector-sep {
      transform: rotate(90deg);
      align-self: center;
    }
  }
  .region-card__stats {
    grid-template-columns: repeat(2, 1fr);
  }
  .district-rail {
    grid-template-columns: repeat(2, 1fr);
  }
}
</style>
