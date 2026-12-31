<script setup lang="ts">
// 文化地图（原型 PC2 / M2）：三级下钻 + 级联选择器 + 地区名片 + 辖区 rail + 附近条目
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import PageHero from '@/components/ink/PageHero.vue'
import InkMap from '@/components/maps/InkMap/InkMap.vue'
import LoadingBlock from '@/components/ink/LoadingBlock.vue'
import InkIcon from '@/components/common/InkIcon.vue'
import InkTag from '@/components/ink/InkTag.vue'
import CategoryCover from '@/components/common/CategoryCover.vue'
import { getRegionChildren, getRegionDetailStats, getRegionStats, type RegionStat } from '@/api/region'
import { getRegions } from '@/api/region'
import { listEntries } from '@/api/entry'
import { useCommonStore } from '@/stores/common'
import { useMapStore } from '@/stores/map'
import { formatCount } from '@/utils/format'
import type { EntrySummary, Region } from '@/types'
import type { MapMarker } from '@/components/maps/InkMap/layers/scatter'
// 参考版舞台背景（远山云海 + 黄海帆船）与辖区名片配图（对照 map.html 济南辖区图池）
import stageBg from '@/assets/images/map-stage-bg.jpeg'
import districtBaotu from '@/assets/images/map/spring-baotu.jpeg'
import districtJiefangge from '@/assets/images/map/jinan-jiefangge.jpeg'
import districtWulong from '@/assets/images/map/spring-wulong.jpeg'
import districtDaming from '@/assets/images/map/spring-daming.jpeg'
import districtQianfoshan from '@/assets/images/map/jinan-qianfoshan.jpeg'
import districtLingyansi from '@/assets/images/map/jinan-lingyansi.jpeg'

const router = useRouter()
const common = useCommonStore()
const mapStore = useMapStore()

const loading = ref(true)
// 图层档（首页同款）：水墨地形贴图 / 真实卫星影像（卫星层仅省域档生效，下钻后回到水墨档）
const mapLayer = ref<'map' | 'satellite'>('map')
const regionStats = ref<RegionStat[]>([])
const districtStats = ref<RegionStat[]>([])
const markers = ref<MapMarker[]>([])
const allEntries = ref<EntrySummary[]>([])
const cities = ref<Region[]>([])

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
// 辖区一览标题固定用所选城市：选到区县时仍显示其上级市，避免“历下区辖区一览”
const currentCityName = computed(
  () => mapStore.breadcrumb.find((c) => c.level === 'city')?.name ?? '山东省',
)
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
    try {
      districtStats.value = await getRegionDetailStats(city)
    } catch {
      // 统计接口失败时退回辖区名单，保证“辖区一览”联动不中断
      const children = await getRegionChildren(city).catch(() => [])
      districtStats.value = children.map((r) => ({
        adcode: r.adcode,
        name: r.name,
        center: r.center,
        entryCount: r.entryCount ?? 0,
      }))
    }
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

// 省辖市级联数据：省级用全市统计，市级用辖区统计，区县级只显示所选区县
const railItems = computed(() => {
  if (mapStore.level === 'province') return regionStats.value
  if (mapStore.level === 'district') {
    return districtStats.value.filter((d) => d.adcode === mapStore.currentAdcode)
  }
  return districtStats.value
})

// ---- 参考版页面 chrome：舞台缩放工具条 / 辖区配图 / 精选大卡 ----

// 地图舞台左侧 +/- 工具条：复用 InkMap 暴露的 echarts 实例（滚轮缩放同源）
const mapRef = ref<InstanceType<typeof InkMap> | null>(null)
function zoomBy(delta: number) {
  const chart = mapRef.value?.getInstance()?.chart
  if (!chart) return
  const geo = (chart.getOption() as { geo?: Array<{ zoom?: number }> }).geo?.[0]
  const next = Math.min(6, Math.max(0.8, Number(((geo?.zoom ?? 1) + delta).toFixed(2))))
  chart.setOption({ geo: { zoom: next } })
}

// 辖区名片配图：济南六区对照参考稿取图，其余地市/区县按 adcode 轮换图池
const districtImagePool = [
  districtBaotu,
  districtJiefangge,
  districtWulong,
  districtDaming,
  districtQianfoshan,
  districtLingyansi,
]
const districtImageByName: Record<string, string> = {
  历下区: districtBaotu,
  市中区: districtJiefangge,
  槐荫区: districtWulong,
  天桥区: districtDaming,
  历城区: districtQianfoshan,
  长清区: districtLingyansi,
}
function districtImageOf(item: RegionStat) {
  return districtImageByName[item.name] ?? districtImagePool[item.adcode % districtImagePool.length]
}

// 精选内容大卡：当前视野首条精选条目，无精选时回落到浏览榜榜首
const featuredEntry = computed(
  () => scopedEntries.value.find((e) => e.status === 'featured') ?? nearbyEntries.value[0],
)
const featuredOrg = computed(
  () => featuredEntry.value?.school || featuredEntry.value?.authorName || '齐鲁拾遗',
)
</script>

<template>
  <div class="map-page">
    <PageHero title="文化地图" seal="拾遗" subtitle="一图阅齐鲁 · 拾遗见山河" />

    <section class="container map-wrap">
      <!-- 面包屑：首页 › 文化地图 › 下钻路径（点击可回退，与地图下钻同源） -->
      <nav class="breadcrumb map-breadcrumb" aria-label="面包屑">
        <RouterLink to="/" aria-label="首页"><InkIcon name="home" :size="15" /></RouterLink>
        <span class="sep">›</span>
        <RouterLink to="/map">文化地图</RouterLink>
        <template v-for="(crumb, i) in mapStore.breadcrumb" :key="crumb.adcode">
          <span class="sep">›</span>
          <button
            v-if="i < mapStore.breadcrumb.length - 1"
            type="button"
            @click="mapStore.drillUp(crumb.level)"
          >
            {{ crumb.name }}
          </button>
          <span v-else aria-current="page">{{ crumb.name }}</span>
        </template>
      </nav>

      <!-- 三级联动下拉 -->
      <div class="region-selects">
        <label class="region-select">
          <span class="region-select__ico"><InkIcon name="home" :size="17" /></span>
          <select :value="370000" disabled aria-label="省级选择">
            <option :value="370000">山东省</option>
          </select>
          <InkIcon name="arrowRight" :size="16" class="region-select__caret" />
        </label>
        <label class="region-select">
          <span class="region-select__ico"><InkIcon name="school" :size="17" /></span>
          <select v-model.number="citySelected" aria-label="城市选择">
            <option :value="0" disabled>选择城市</option>
            <option v-for="c in cities" :key="c.adcode" :value="c.adcode">{{ c.name }}</option>
          </select>
          <InkIcon name="arrowRight" :size="16" class="region-select__caret" />
        </label>
        <label class="region-select" :class="{ 'is-disabled': mapStore.level === 'province' }">
          <span class="region-select__ico"><InkIcon name="location" :size="17" /></span>
          <select
            v-model.number="districtSelected"
            :disabled="mapStore.level === 'province'"
            aria-label="县区选择"
          >
            <option :value="0" disabled>选择县区</option>
            <option v-for="d in districtStats" :key="d.adcode" :value="d.adcode">{{ d.name }}</option>
          </select>
          <InkIcon name="arrowRight" :size="16" class="region-select__caret" />
        </label>
      </div>

      <!-- 水墨大地图（首页同款点景插画档）：远山云海舞台 + 地形贴图 + 题诗 / 罗盘 / 缩放 / 黄海竖字 / 图层与工具条 -->
      <section class="panel map-panel">
        <div
          class="map-stage"
          :class="{ 'map-stage--satellite': mapLayer === 'satellite' }"
          :style="{ '--map-stage-bg': `url(${stageBg})` }"
        >
          <p class="map-stage__poem">一图览齐鲁<br />拾遗见山河</p>
          <div class="map-compass" aria-hidden="true">
            <b>N</b>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="9.2" />
              <path d="M15.5 8.5 13 13l-4.5 2.5L11 11z" fill="currentColor" stroke="none" />
            </svg>
          </div>
          <div class="map-zoom">
            <button type="button" aria-label="放大地图" @click="zoomBy(0.3)">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 5v14M5 12h14" /></svg>
            </button>
            <button type="button" aria-label="缩小地图" @click="zoomBy(-0.3)">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 12h14" /></svg>
            </button>
          </div>
          <LoadingBlock v-if="loading" text="正在铺陈水墨地图…" :min-height="isMobile ? '430px' : '580px'" />
          <InkMap
            v-else
            ref="mapRef"
            bare
            landmarks
            highlight
            :show-decor="false"
            :markers="markers"
            :region-stats="regionStats"
            :height="isMobile ? 430 : 580"
            :satellite="mapLayer === 'satellite'"
            @marker-click="onMarkerClick"
          />
          <p class="map-sea-label" aria-hidden="true">黄海</p>
          <div class="map-stage__bar">
            <span class="map-dist-tag">
              <InkIcon name="mapPin" :size="16" />{{ currentCrumb.name }}文化资源分布图
            </span>
            <div class="map-stage__actions">
              <!-- 地图 / 卫星图层切换（首页同款分段控件） -->
              <div class="map-layers">
                <button
                  type="button"
                  class="map-layers__btn"
                  :class="{ 'is-active': mapLayer === 'map' }"
                  @click="mapLayer = 'map'"
                >
                  地图
                </button>
                <button
                  type="button"
                  class="map-layers__btn"
                  :class="{ 'is-active': mapLayer === 'satellite' }"
                  @click="mapLayer = 'satellite'"
                >
                  卫星
                </button>
              </div>
              <button class="map-switch" type="button" @click="mapStore.reset()">
                <InkIcon name="refresh" :size="16" />切换城市
              </button>
            </div>
          </div>
        </div>
      </section>

      <!-- 地区名片 -->
      <section class="panel city-card">
        <div class="city-card__cover">
          <CategoryCover
            :category-key="mapStore.level === 'province' ? 'memory' : 'street'"
            height="100%"
            :show-glyph="false"
            class="city-card__cover-img"
          />
          <div class="city-card__name">
            <b class="brush-title">{{ currentCrumb.name }}</b>
            <span>{{ regionTagline }}</span>
          </div>
        </div>
        <div class="city-card__body">
          <p class="city-card__desc">{{ regionDescription }}</p>
          <div class="city-stats">
            <div v-for="s in cardStats" :key="s.label" class="city-stat">
              <span class="city-stat__ico"><InkIcon :name="s.icon" :size="18" /></span>
              <div class="city-stat__value">{{ s.value }}</div>
              <div class="city-stat__label">{{ s.label }}</div>
            </div>
          </div>
        </div>
      </section>

      <!-- 辖区一览 -->
      <section class="panel district-panel">
        <div class="panel__head">
          <span class="panel__icon"><InkIcon name="grid" :size="18" /></span>
          <h2>{{
            mapStore.level === 'province'
              ? '地市一览'
              : mapStore.level === 'district'
                ? `${currentCityName}-${currentCrumb.name}辖区一览`
                : `${currentCityName}辖区一览`
          }}</h2>
          <span class="panel__sub">共 {{ railItems.length }} 个{{ mapStore.level === 'province' ? '地市' : '区县' }}</span>
          <RouterLink to="/entries" class="panel__more">查看全部 <InkIcon name="arrowRight" :size="15" /></RouterLink>
        </div>
        <div v-if="railItems.length" class="district-strip">
          <button
            v-for="item in railItems"
            :key="item.adcode"
            type="button"
            class="district-card"
            :class="{ 'is-active': item.adcode === mapStore.currentAdcode }"
            @click="mapStore.level === 'province' ? drillCity(item) : drillDistrict(item)"
          >
            <span class="district-card__media">
              <img :src="districtImageOf(item)" :alt="item.name" loading="lazy" />
            </span>
            <span class="district-card__cap">
              <b>{{ item.name }}</b>
              <span :class="{ 'is-empty': !item.entryCount }">
                {{ item.entryCount ? `${item.entryCount} 条` : '暂无收录条目' }}
              </span>
            </span>
          </button>
        </div>
        <p v-else class="district-empty">该地市的辖区档案正在田野采集整理中，敬请期待。</p>
      </section>

      <!-- 精选内容 + 附近条目榜 -->
      <div class="map-bottom">
        <section class="panel">
          <div class="panel__head">
            <span class="panel__icon"><InkIcon name="star" :size="18" /></span>
            <h2>精选内容</h2>
            <RouterLink to="/entries" class="panel__more">查看更多 <InkIcon name="arrowRight" :size="15" /></RouterLink>
          </div>
          <RouterLink v-if="featuredEntry" :to="`/entries/${featuredEntry.id}`" class="featured-card">
            <div class="featured-card__cover">
              <img
                v-if="featuredEntry.cover"
                :src="featuredEntry.cover"
                :alt="featuredEntry.title"
                loading="lazy"
              />
              <CategoryCover
                v-else
                :category-key="featuredEntry.categoryKey"
                :seed="featuredEntry.id"
                height="100%"
                :show-glyph="false"
                class="featured-card__cover-img"
              />
            </div>
            <div class="featured-card__body">
              <h3>{{ featuredEntry.title }}</h3>
              <div class="featured-card__tags">
                <InkTag type="primary">{{ featuredEntry.categoryLabel }}</InkTag>
                <InkTag
                  v-for="(t, i) in featuredEntry.tags.slice(0, 2)"
                  :key="t"
                  :type="i === 1 ? 'jade' : 'primary'"
                >
                  {{ t }}
                </InkTag>
              </div>
              <p>{{ featuredEntry.summary }}</p>
              <div class="featured-card__foot">
                <span class="featured-card__avatar">{{ featuredOrg.charAt(0) }}</span>
                <b>{{ featuredOrg }}</b>
                <span class="meta-item"><InkIcon name="eye" :size="15" /><b>{{ formatCount(featuredEntry.viewCount) }}</b></span>
                <span class="meta-item"><InkIcon name="heart" :size="15" /><b>{{ formatCount(featuredEntry.likeCount) }}</b></span>
              </div>
            </div>
          </RouterLink>
          <p v-else class="district-empty">精选条目正在田野采集整理中，敬请期待。</p>
        </section>

        <section class="panel">
          <div class="panel__head">
            <span class="panel__icon"><InkIcon name="mapPin" :size="18" /></span>
            <h2>附近的文化条目</h2>
            <RouterLink to="/entries" class="panel__more">查看更多 <InkIcon name="arrowRight" :size="15" /></RouterLink>
          </div>
          <ol v-if="nearbyEntries.length" class="nearby-list">
            <li v-for="(e, i) in nearbyEntries" :key="e.id" class="nearby-item">
              <span class="nearby-item__rank">{{ i + 1 }}</span>
              <RouterLink :to="`/entries/${e.id}`" class="nearby-item__link">
                <span class="nearby-item__thumb">
                  <img v-if="e.cover" :src="e.cover" :alt="e.title" loading="lazy" />
                  <CategoryCover
                    v-else
                    :category-key="e.categoryKey"
                    :seed="e.id"
                    height="100%"
                    :show-glyph="false"
                    class="nearby-item__thumb-img"
                  />
                </span>
                <span class="nearby-item__main">
                  <b>{{ e.title }}</b>
                  <InkTag type="primary">{{ e.categoryLabel }}</InkTag>
                </span>
                <span class="nearby-item__views">
                  <InkIcon name="eye" :size="14" />{{ formatCount(e.viewCount) }}
                </span>
              </RouterLink>
            </li>
          </ol>
          <p v-else class="district-empty">暂无条目，去条目列表看看吧。</p>
        </section>
      </div>
    </section>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

// 对齐 高度还原前端界面/assets/css/map.css + components.css（panel / breadcrumb / tag-chip）

.map-wrap {
  padding-top: 22px;
  padding-bottom: 18px;
}

// ---------- 面包屑 ----------
.map-breadcrumb {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
  margin-bottom: 14px;
  font-size: 13px;
  color: $color-ink-500;

  a {
    display: inline-flex;
    align-items: center;
    color: $color-primary-600;
    &:hover {
      text-decoration: underline;
    }
  }
  button {
    font-size: 13px;
    color: $color-primary-600;
    &:hover {
      text-decoration: underline;
    }
  }
  .sep {
    color: $color-ink-400;
  }
  [aria-current] {
    color: $color-ink-800;
    font-weight: 600;
  }
}

// ---------- 三级联动下拉 ----------
.region-selects {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
  margin-bottom: 18px;
}
.region-select {
  position: relative;
  display: flex;
  align-items: center;
  gap: 9px;
  background: $color-card;
  border: $border-light;
  border-radius: $radius-base;
  box-shadow: $shadow-xs;
  padding: 0 38px 0 14px;
  height: 52px;
  cursor: pointer;
  transition: border-color $transition-base, box-shadow $transition-base;

  &:hover {
    border-color: $color-primary-300;
    box-shadow: $shadow-sm;
  }

  &__ico {
    width: 30px;
    height: 30px;
    flex: none;
    border-radius: 9px;
    display: grid;
    place-items: center;
    color: #fff;
    background: linear-gradient(145deg, $color-primary-500, $color-primary-700);
  }

  select {
    flex: 1;
    min-width: 0;
    appearance: none;
    -webkit-appearance: none;
    border: 0;
    background: transparent;
    font-size: 15px;
    font-weight: 700;
    color: $color-ink-800;
    cursor: pointer;
    font-family: inherit;

    &:disabled {
      color: $color-ink-400;
      cursor: not-allowed;
    }
  }

  &__caret {
    position: absolute;
    right: 13px;
    top: 50%;
    transform: translateY(-50%) rotate(90deg);
    color: $color-ink-400;
    pointer-events: none;
  }

  &:has(select:disabled),
  &.is-disabled {
    background: $color-paper-100;
  }
}

// ---------- 内容面板（components.css .panel） ----------
.panel {
  background: rgba(255, 254, 251, 0.95);
  border: $border-light;
  border-radius: $radius-lg;
  box-shadow: $shadow-sm;
  padding: 22px 24px;

  & + & {
    margin-top: 18px;
  }

  &__head {
    display: flex;
    align-items: center;
    gap: 9px;
    margin-bottom: 14px;

    h2 {
      font-size: 18px;
      font-weight: 800;
      color: $color-ink-900;
    }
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
  &__sub {
    font-size: $fs-xs;
    color: $color-ink-400;
  }
  &__more {
    margin-left: auto;
    font-size: 13px;
    color: $color-primary-600;
    display: inline-flex;
    align-items: center;
    gap: 2px;
    flex-shrink: 0;

    &:hover {
      text-decoration: underline;
    }
  }
}

// ---------- 地图大卡 ----------
.map-panel {
  padding: 14px;
}
.map-stage {
  position: relative;
  border-radius: $radius-base;
  overflow: hidden;
  // 兜底色：图片未就绪时仍是淡青纸面
  background: #eaf2f6;
  border: 1px solid rgba(31, 85, 122, 0.1);

  // 远山云海 + 黄海帆船舞台背景（青绿山水）
  &::before {
    content: '';
    position: absolute;
    inset: 0;
    z-index: 0;
    background-image: var(--map-stage-bg);
    background-size: cover;
    background-position: center;
    background-repeat: no-repeat;
    opacity: 0.92;
  }
  // 薄雾白层：压低背景对比，保证半透明地图区块与市名可读
  &::after {
    content: '';
    position: absolute;
    inset: 0;
    z-index: 0;
    background:
      linear-gradient(90deg, rgba(244, 249, 250, 0.6), rgba(244, 249, 250, 0.28) 52%, rgba(234, 242, 246, 0.12)),
      radial-gradient(120% 100% at 50% 45%, rgba(255, 255, 255, 0.25), rgba(255, 255, 255, 0) 70%);
    pointer-events: none;
  }

  // 悬浮模式地图浮于舞台之上；内嵌工具栏让位给页面级面包屑（参考页无图例）
  :deep(.ink-map) {
    position: relative;
    z-index: 1;
  }
  :deep(.ink-map__toolbar) {
    display: none;
  }
  .loading-block {
    position: relative;
    z-index: 1;
    margin: 0;
  }

  // 卫星档（首页同款）：题字换浅色，压住夜色卫星影像周边的深海光晕
  &.map-stage--satellite {
    .map-stage__poem,
    .map-sea-label {
      color: rgba(234, 246, 255, 0.92);
      text-shadow: 0 1px 12px rgba(6, 30, 50, 0.85);
    }
  }

  &__poem {
    position: absolute;
    left: 20px;
    top: 22px;
    z-index: 3;
    font-family: $font-brush;
    font-size: 23px;
    line-height: 1.7;
    color: $color-primary-700;
    letter-spacing: 0.1em;
    opacity: 0.85;
    pointer-events: none;
  }
}
// 黄海竖排毛笔字（落于背景海面、地图之外）
.map-sea-label {
  position: absolute;
  right: 3.2%;
  top: 30%;
  z-index: 2;
  writing-mode: vertical-rl;
  font-family: $font-brush;
  font-size: 46px;
  letter-spacing: 0.38em;
  color: rgba(31, 85, 122, 0.82);
  text-shadow: 0 1px 8px rgba(255, 255, 255, 0.85);
  pointer-events: none;
}
.map-compass {
  position: absolute;
  right: 20px;
  top: 18px;
  z-index: 3;
  width: 52px;
  height: 52px;
  border-radius: 50%;
  // 原型深蓝立体罗盘
  background: linear-gradient(150deg, #2f6f96, #1f557a 70%, #163d5a);
  border: 2px solid rgba(255, 255, 255, 0.75);
  color: #fff;
  display: grid;
  place-items: center;
  box-shadow: 0 4px 12px rgba(31, 85, 122, 0.38), inset 0 1px 2px rgba(255, 255, 255, 0.45);
  pointer-events: none;

  b {
    font-size: 12px;
    line-height: 1;
    position: absolute;
    top: 5px;
    color: #fff;
  }
  svg {
    width: 30px;
    height: 30px;
    margin-top: 7px;
  }
}
.map-zoom {
  position: absolute;
  left: 18px;
  top: 50%;
  transform: translateY(-50%);
  z-index: 3;
  display: flex;
  flex-direction: column;
  border-radius: $radius-base;
  overflow: hidden;
  box-shadow: $shadow-sm;

  button {
    width: 40px;
    height: 40px;
    background: rgba(255, 254, 251, 0.95);
    color: $color-primary-700;
    display: grid;
    place-items: center;
    transition: background $transition-base;

    & + button {
      border-top: 1px solid rgba(31, 85, 122, 0.14);
    }
    &:hover {
      background: $color-primary-50;
    }
    svg {
      width: 17px;
      height: 17px;
    }
  }
}
.map-stage__bar {
  position: absolute;
  left: 18px;
  right: 18px;
  bottom: 16px;
  z-index: 3;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  pointer-events: none;

  > * {
    pointer-events: auto;
  }
}
.map-dist-tag {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 20px;
  border-radius: $radius-pill;
  background: linear-gradient(135deg, $color-primary-600, $color-primary-800);
  color: #fff;
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 0.04em;
  box-shadow: $shadow-ink;
}
.map-stage__actions {
  display: flex;
  align-items: center;
  gap: 10px;
}
.map-layers {
  display: flex;
  background: rgba(255, 254, 251, 0.92);
  border: 1.5px solid rgba(31, 85, 122, 0.3);
  border-radius: $radius-base;
  overflow: hidden;

  &__btn {
    padding: 10px 18px;
    font-size: 14px;
    font-weight: 700;
    color: $color-primary-700;
    transition: all $transition-base;

    & + & {
      border-left: 1px solid rgba(31, 85, 122, 0.18);
    }
    &:hover {
      background: $color-primary-50;
    }
    &.is-active {
      color: #fff;
      background: linear-gradient(140deg, $color-primary-500, $color-primary-700);
    }
  }
}
.map-switch {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 20px;
  border-radius: $radius-pill;
  background: rgba(255, 254, 251, 0.95);
  border: 1.5px solid rgba(31, 85, 122, 0.3);
  color: $color-primary-700;
  font-size: 14px;
  font-weight: 700;
  transition: all $transition-base;

  &:hover {
    background: $color-primary-50;
    border-color: $color-primary-400;
  }
}

// ---------- 地区名片 ----------
.city-card {
  display: grid;
  grid-template-columns: 330px 1fr;
  gap: 24px;
  margin-top: 18px;
  padding: 0;
  overflow: hidden;

  &__cover {
    position: relative;
    min-height: 250px;
  }
  &__cover-img {
    position: absolute;
    inset: 0;
    height: 100%;
  }
  &__name {
    position: absolute;
    left: 18px;
    bottom: 16px;
    z-index: 3;
    color: #fff;
    text-shadow: 0 2px 10px rgba(0, 0, 0, 0.5);

    b {
      display: block;
      font-size: 30px;
      letter-spacing: 0.08em;
      line-height: 1.2;
      color: #fff;
    }
    span {
      font-size: 13px;
      font-weight: 600;
      opacity: 0.92;
    }
  }
  &__body {
    padding: 22px 24px 22px 0;
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  &__desc {
    font-size: 14px;
    line-height: 1.95;
    color: $color-ink-700;
    text-align: justify;
  }
}
.city-stats {
  margin-top: auto;
  padding-top: 18px;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}
.city-stat {
  text-align: center;
  padding: 12px 6px;
  border-radius: $radius-base;
  background: linear-gradient(180deg, $color-primary-50, rgba(232, 241, 247, 0.4));
  border: 1px solid rgba(31, 85, 122, 0.1);

  &__ico {
    width: 34px;
    height: 34px;
    margin: 0 auto 6px;
    border-radius: 10px;
    display: grid;
    place-items: center;
    color: #fff;
    background: linear-gradient(145deg, $color-primary-500, $color-primary-700);
  }
  &__value {
    font-size: 22px;
    font-weight: 800;
    color: $color-primary-800;
    line-height: 1.2;
  }
  &__label {
    font-size: 12.5px;
    color: $color-ink-500;
    margin-top: 3px;
  }
}

// ---------- 辖区横滑 ----------
.district-strip {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 13px;
}
.district-card {
  display: block;
  width: 100%;
  border-radius: $radius-base;
  overflow: hidden;
  background: $color-card;
  border: $border-light;
  cursor: pointer;
  text-align: left;
  transition: transform $transition-base, box-shadow $transition-base, border-color $transition-base;

  &:hover {
    transform: translateY(-3px);
    box-shadow: $shadow-base;
  }
  &.is-active {
    border-color: rgba(185, 138, 72, 0.9);
    box-shadow: $shadow-ink;
  }

  &__media {
    display: block;
    aspect-ratio: 4 / 3;
    overflow: hidden;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }
  &__cap {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 9px 11px;
    font-size: 13px;

    b {
      color: $color-ink-800;
    }
    span {
      color: $color-primary-600;
      font-weight: 700;
      font-size: 12.5px;

      // 零条目区县：弱化提示替代「0 条」
      &.is-empty {
        color: $color-ink-400;
        font-weight: 500;
        font-style: normal;
      }
    }
  }
}
.district-empty {
  font-size: 13.5px;
  color: $color-ink-400;
  padding: 18px 4px 6px;
  text-align: center;
}

// ---------- 底部双栏 ----------
.map-bottom {
  display: grid;
  grid-template-columns: 7fr 5fr;
  gap: 18px;
  margin-top: 18px;
  // 两侧面板等高：精选大卡与附近榜单顶底对齐
  align-items: stretch;

  .panel {
    margin-top: 0;
    display: flex;
    flex-direction: column;
  }

  // 精选大卡撑满剩余高度，正文垂直居中避免底部留白
  .featured-card {
    flex: 1;
  }

  // 附近榜单拉伸铺满，行距均匀分布
  .nearby-list {
    flex: 1;
    align-content: space-between;
  }
}

// 精选内容大卡
.featured-card {
  display: grid;
  grid-template-columns: 230px 1fr;
  gap: 18px;
  border-radius: $radius-base;
  overflow: hidden;
  cursor: pointer;
  border: 1px solid rgba(31, 85, 122, 0.1);
  background: linear-gradient(180deg, #fffdf7, $color-paper-100);
  transition: box-shadow $transition-base;

  &:hover {
    box-shadow: $shadow-base;
  }

  &__cover {
    position: relative;
    min-height: 190px;

    img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }
  &__cover-img {
    position: absolute;
    inset: 0;
    height: 100%;
  }
  &__body {
    padding: 16px 18px 16px 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    justify-content: center;

    h3 {
      font-size: 18px;
      font-weight: 800;
      color: $color-ink-900;
    }
    p {
      font-size: 13.5px;
      line-height: 1.85;
      color: $color-ink-600;
      @include ellipsis-multi(3);
    }
  }
  &__tags {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin: 10px 0;
  }
  &__foot {
    display: flex;
    align-items: center;
    gap: 9px;
    margin-top: 14px;
    font-size: 12.5px;
    color: $color-ink-500;

    b {
      font-weight: 700;
      color: $color-ink-700;
    }
    .meta-item {
      margin-left: auto;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      color: $color-ink-500;

      & + .meta-item {
        margin-left: 12px;
      }
    }
  }
  &__avatar {
    width: 26px;
    height: 26px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    font-size: 12px;
    font-weight: 700;
    color: #fff;
    flex: none;
    background: linear-gradient(145deg, $color-primary-500, $color-primary-700);
    box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.6);
  }
}

// 附近条目榜
.nearby-list {
  display: grid;
  gap: 14px;
}
.nearby-item {
  display: flex;
  align-items: center;
  gap: 12px;

  &__rank {
    flex: none;
    width: 26px;
    height: 26px;
    border-radius: 8px;
    display: grid;
    place-items: center;
    font-size: 14px;
    font-weight: 800;
    color: $color-primary-700;
    background: $color-primary-50;
    border: 1px solid rgba(31, 85, 122, 0.14);
  }
  &:nth-child(1) .nearby-item__rank {
    color: #fff;
    background: linear-gradient(145deg, $color-ochre-300, $color-ochre-700);
    border-color: transparent;
  }
  &:nth-child(2) .nearby-item__rank {
    color: #fff;
    background: linear-gradient(145deg, #7fa8c4, $color-primary-600);
    border-color: transparent;
  }
  &:nth-child(3) .nearby-item__rank {
    color: #fff;
    background: linear-gradient(145deg, #c08a5a, #9c6b41);
    border-color: transparent;
  }

  &__link {
    display: flex;
    align-items: center;
    gap: 12px;
    flex: 1;
    min-width: 0;
  }
  &__thumb {
    position: relative;
    width: 64px;
    height: 52px;
    border-radius: $radius-sm;
    overflow: hidden;
    flex: none;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }
  &__thumb-img {
    position: absolute;
    inset: 0;
    height: 100%;
  }
  &__main {
    flex: 1;
    min-width: 0;

    b {
      font-size: 14.5px;
      color: $color-ink-800;
      display: block;
      @include ellipsis;
    }
    :deep(.ink-tag) {
      margin-top: 5px;
      padding: 2px 10px;
      font-size: 11.5px;
    }
  }
  &__views {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 12.5px;
    color: $color-ink-400;
  }
}

// ---------- 响应式（对齐参考断点 1180 / 860） ----------
@include respond-to(laptop) {
  .map-bottom {
    grid-template-columns: 1fr;
  }
  .district-strip {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@include respond-to(tablet) {
  .map-page {
    overflow-x: clip;
  }
  .map-wrap {
    padding-top: 12px;
  }

  // 三级下拉同排紧凑
  .region-selects {
    gap: 8px;
    margin-bottom: 12px;
  }
  .region-select {
    height: 44px;
    padding: 0 30px 0 9px;
    gap: 6px;

    &__ico {
      width: 24px;
      height: 24px;
      border-radius: 7px;

      svg {
        width: 13px;
        height: 13px;
      }
    }
    select {
      font-size: 12.5px;
    }
    &__caret {
      right: 8px;
      width: 13px;
      height: 13px;
    }
  }

  .map-view__hint {
    font-size: $fs-xs;
  }

  // 地图舞台
  .map-panel {
    padding: 8px;
  }
  .map-stage__poem {
    font-size: 16px;
    left: 12px;
    top: 12px;
    line-height: 1.6;
  }
  // 移动版海面空间窄，黄海字下沉避开威海
  .map-sea-label {
    font-size: 24px;
    right: 2%;
    top: 57%;
    letter-spacing: 0.26em;
  }
  .map-compass {
    width: 42px;
    height: 42px;
    right: 12px;
    top: 10px;

    svg {
      width: 24px;
      height: 24px;
    }
  }
  .map-zoom {
    left: 10px;
    top: 38%;

    button {
      width: 34px;
      height: 34px;
    }
  }
  .map-stage__bar {
    left: 10px;
    right: 10px;
    bottom: 10px;
  }
  .map-stage__actions {
    gap: 6px;
  }
  .map-layers__btn {
    padding: 8px 12px;
    font-size: 11.5px;
  }
  .map-dist-tag {
    padding: 8px 13px;
    font-size: 11.5px;
  }
  .map-switch {
    padding: 8px 13px;
    font-size: 11.5px;
  }

  // 地区名片：左图右文，右侧 desc 下四指标纯数字横排、无图标无框
  .city-card {
    grid-template-columns: minmax(0, 0.92fr) minmax(0, 1.08fr);
    gap: 0;

    &__cover {
      min-height: 100%;
    }
    &__name {
      left: 10px;
      bottom: 10px;

      b {
        font-size: 20px;
      }
      span {
        font-size: 10px;
      }
    }
    &__body {
      min-width: 0;
      padding: 12px 10px 12px 12px;
    }
    &__desc {
      font-size: 11.5px;
      line-height: 1.7;
      @include ellipsis-multi(4);
    }
  }
  .city-stats {
    width: 100%;
    min-width: 0;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0;
    padding: 10px 0 0;
    border-top: 1px solid rgba(31, 85, 122, 0.08);
  }
  .city-stat {
    padding: 0;
    border: 0;
    border-radius: 0;
    background: none;
    min-width: 0;

    &__ico {
      display: none;
    }
    &__value {
      font-size: 13px;
      line-height: 1.3;
      white-space: nowrap;
    }
    &__label {
      font-size: 9px;
      margin-top: 2px;
      white-space: nowrap;
    }
  }

  .panel {
    padding: 16px;
  }

  // 辖区横滑
  .district-strip {
    display: flex;
    overflow-x: auto;
    gap: 10px;
    padding-bottom: 8px;
    scroll-snap-type: x mandatory;

    &::-webkit-scrollbar {
      display: none;
    }
  }
  .district-card {
    flex: 0 0 112px;
    scroll-snap-align: start;

    &__cap {
      flex-direction: column;
      align-items: flex-start;
      gap: 2px;
      padding: 7px 9px;
    }
  }

  // 精选卡
  .featured-card {
    grid-template-columns: 128px 1fr;
    gap: 12px;

    &__cover {
      min-height: 150px;
    }
    &__body {
      padding: 12px 12px 12px 0;

      h3 {
        font-size: 15.5px;
      }
      p {
        font-size: 12px;
        @include ellipsis-multi(2);
      }
    }
    &__foot {
      flex-wrap: wrap;
      row-gap: 6px;
    }
  }

  // 附近条目序号：原型为圆形奖牌
  .nearby-item__rank {
    border-radius: 50%;
    width: 24px;
    height: 24px;
    font-size: 13px;
  }
}
</style>
