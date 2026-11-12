<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import PageHero from '@/components/ink/PageHero.vue'
import InkTabs, { type TabItem } from '@/components/ink/InkTabs.vue'
import InkMap from '@/components/maps/InkMap/InkMap.vue'
import LoadingBlock from '@/components/ink/LoadingBlock.vue'
import { getRegionStats, type RegionStat } from '@/api/region'
import { listEntries } from '@/api/entry'
import { useCommonStore } from '@/stores/common'
import type { MapMode } from '@/stores/map'
import type { MapMarker } from '@/components/maps/InkMap/layers/scatter'

const router = useRouter()
const common = useCommonStore()

const loading = ref(true)
const mode = ref<MapMode>('bubble')
const regionStats = ref<RegionStat[]>([])
const markers = ref<MapMarker[]>([])

const modeTabs: TabItem[] = [
  { key: 'bubble', label: '密度气泡' },
  { key: 'scatter', label: '条目标记' },
  { key: 'region', label: '区域填充' },
]

// 移动端压缩地图高度，保证 390px 视口下一屏可见工具栏与地图主体
const mobileQuery = window.matchMedia('(max-width: 768px)')
const isMobile = ref(mobileQuery.matches)
const onScreenChange = (e: MediaQueryListEvent) => (isMobile.value = e.matches)

onMounted(async () => {
  try {
    const [stats, entryPage] = await Promise.all([
      getRegionStats(),
      listEntries({ page: 1, pageSize: 100 }),
    ])
    regionStats.value = stats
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

onMounted(() => mobileQuery.addEventListener('change', onScreenChange))
onUnmounted(() => mobileQuery.removeEventListener('change', onScreenChange))

function onMarkerClick(marker: MapMarker) {
  if (marker.id) router.push(`/entries/${marker.id}`)
  else common.showToast(`${marker.name}：${marker.count ?? 0} 条文化条目`, 'info')
}
</script>

<template>
  <div>
    <PageHero
      compact
      title="文化地图"
      subtitle="一图览尽齐鲁乡土文化 · 点击行政区下钻，点击标记阅读条目"
    />
    <section class="container map-view">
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
    </section>
  </div>
</template>

<style scoped lang="scss">
@use '@/styles/variables' as *;
@use '@/styles/mixins' as *;

.map-view {
  padding-bottom: $sp-12;

  &__bar {
    @include flex-between;
    gap: $sp-4;
    margin-bottom: $sp-4;
    flex-wrap: wrap;
  }

  &__hint {
    font-size: $fs-sm;
    color: $color-ink-500;
  }
}
</style>
