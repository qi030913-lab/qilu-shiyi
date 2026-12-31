// InkMap 大脑：GeoJSON 懒加载、三级下钻状态机、option 装配、事件分发
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import type { EChartsOption } from 'echarts'
import { useMapStore, type MapMode } from '@/stores/map'
import { getRegionDetailStats, type RegionStat } from '@/api/region'
import { featureIndex, loadMap, type GeoFeatureProps, type GeoJson } from './geoLoader'
import { buildGeoLayer } from './layers/geo'
import { buildBubbleSeries, buildMarkerSeries, type MapMarker } from './layers/scatter'
import { buildLandmarkSeries, landmarkCities, loadCentroids, type CentroidMap } from './layers/landmarks'
import { inkTooltip } from './inkTheme'

export interface InkMapProps {
  mode: MapMode
  markers: MapMarker[]
  regionStats: RegionStat[]
  readonly?: boolean
  landmarks?: boolean
  pageStyle?: boolean
}

export interface InkMapEvents {
  ready: []
  'marker-click': [MapMarker]
  'region-click': [{ props: GeoFeatureProps; level: string }]
  drill: [unknown]
}

export type InkMapEmit = <K extends keyof InkMapEvents>(event: K, ...args: InkMapEvents[K]) => void

// ECharts 事件/格式化回调入参结构宽松，局部定义避免泄漏 echarts 内部联合类型
interface LooseParams {
  componentType?: string
  name?: string
  data?: unknown
  value?: unknown
}

function markerOf(data: unknown): MapMarker | undefined {
  return (data as { marker?: MapMarker } | null | undefined)?.marker
}

const PROVINCE = 370000

function cityAdcodeOf(adcode: number): number {
  return Number(String(adcode).slice(0, 4) + '00')
}

export function useInkMap(props: InkMapProps, emit: InkMapEmit) {
  const mapStore = useMapStore()
  const chartRef = ref()
  const loading = ref(false)
  const currentGeo = ref<GeoJson | null>(null)
  const districtStats = ref<RegionStat[]>([])
  const ready = ref(false)
  const geoReady = ref(false)

  // 点景插画（首页）：质心异步加载 + 窄屏档位跟随视口
  const centroids = ref<CentroidMap>({})
  const narrow = ref(false)
  let narrowMq: MediaQueryList | null = null
  function onNarrowChange(e: MediaQueryListEvent | MediaQueryList) {
    narrow.value = e.matches
  }
  if (props.landmarks) {
    void loadCentroids().then((m) => {
      centroids.value = m
    })
  }
  onMounted(() => {
    if (!props.landmarks) return
    narrowMq = window.matchMedia('(max-width: 860px)')
    narrow.value = narrowMq.matches
    narrowMq.addEventListener('change', onNarrowChange)
  })
  onUnmounted(() => narrowMq?.removeEventListener('change', onNarrowChange))

  // 当前应加载的边界：省级用省界，市/区两级用市界（市内区县轮廓）
  const geoAdcode = computed(() =>
    mapStore.level === 'province' ? PROVINCE : cityAdcodeOf(mapStore.currentAdcode),
  )

  const activeStats = computed<RegionStat[]>(() =>
    mapStore.level === 'province' ? props.regionStats : districtStats.value,
  )

  // 当前层级可见标记：省级按市聚合为气泡，市/区显示具体条目
  const visibleMarkers = computed<MapMarker[]>(() => {
    if (mapStore.level === 'province') {
      return props.regionStats.map((s) => ({
        name: s.name,
        value: s.center,
        count: s.entryCount,
        regionName: s.name,
        adcode: s.adcode,
      }))
    }
    const prefix = String(cityAdcodeOf(mapStore.currentAdcode)).slice(0, 4)
    return props.markers.filter((m) => m.adcode && String(m.adcode).startsWith(prefix))
  })

  const option = computed<EChartsOption>(() => {
    // 边界未注册前不下发 geo option，避免 ECharts "map not exists" 竞态白屏
    if (!geoReady.value) return {} as unknown as EChartsOption
    const geo = buildGeoLayer(geoAdcode.value, props.pageStyle)
    const useLandmarks =
      props.landmarks && mapStore.level === 'province' && Object.keys(centroids.value).length > 0

    if (useLandmarks) {
      // 区块已统一底色，regions 只负责隐藏点景城市的 geo 市名（交给插画下方标签）；
      // emphasis/select 也必须关掉，否则悬停时 geo 的 emphasis.label.show=true 会把市名重新画出来，
      // 与 scatter 的白色市名重叠（例如济宁：插画后方出现深色"济宁"+ 下方白色"济宁"）
      geo.regions = [...landmarkCities(centroids.value, narrow.value)].map((name) => ({
        name,
        label: { show: false },
        emphasis: { label: { show: false } },
        select: { label: { show: false } },
      }))
    }

    return {
      tooltip: {
        ...inkTooltip,
        formatter: (params: LooseParams) => {
          if (params.componentType === 'series') {
            const m = markerOf(params.data)
            if (m) {
              return `<b>${m.name}</b>${m.count ? `<br/>条目数：${m.count}` : ''}<br/><span style="color:#788991">点击查看详情</span>`
            }
          }
          const stat = activeStats.value.find((s) => s.name === params.name)
          return `<b>${params.name}</b><br/>文化条目：${stat?.entryCount ?? 0} 条`
        },
      },
      geo,
      series: useLandmarks
        ? [buildLandmarkSeries(centroids.value, narrow.value)]
        : props.mode === 'bubble'
          ? [
              buildBubbleSeries(
                visibleMarkers.value,
                Math.max(1, ...visibleMarkers.value.map((m) => m.count ?? 1)),
                props.pageStyle,
              ),
            ]
          : buildMarkerSeries(visibleMarkers.value),
    } as unknown as EChartsOption
  })

  async function loadLevel() {
    loading.value = true
    geoReady.value = false
    try {
      currentGeo.value = await loadMap(geoAdcode.value)
      geoReady.value = true
      if (mapStore.level !== 'province') {
        districtStats.value = await getRegionDetailStats(cityAdcodeOf(mapStore.currentAdcode))
      }
      if (!ready.value) {
        ready.value = true
        emit('ready')
      }
    } finally {
      loading.value = false
    }
  }

  function handleClick(params: LooseParams) {
    // 标记点击
    if (params.componentType === 'series') {
      const marker = markerOf(params.data)
      if (marker) emit('marker-click', marker)
      return
    }
    if (props.readonly || !params.name || !currentGeo.value) return

    const index = featureIndex(currentGeo.value)
    const feature = index.get(params.name)
    if (!feature) return
    emit('region-click', { props: feature, level: mapStore.level })

    // 微任务里下钻：避免在 ECharts 点击主进程内同步 setOption 触发重入告警
    queueMicrotask(() => {
      if (mapStore.level === 'province') {
        mapStore.drillTo(feature.adcode, feature.name)
      } else if (mapStore.level === 'city') {
        mapStore.drillTo(feature.adcode, feature.name)
        highlightDistrict(feature.name)
      } else {
        // 区级：切换选中区县（替换面包屑末节点）
        mapStore.drillUp('city')
        mapStore.drillTo(feature.adcode, feature.name)
        highlightDistrict(feature.name)
      }
    })
  }

  function highlightDistrict(name: string) {
    chartRef.value?.dispatchAction({ type: 'geoSelect', geoIndex: 0, name })
  }

  function resize() {
    chartRef.value?.resize()
  }

  function getInstance() {
    return chartRef.value
  }

  watch(geoAdcode, loadLevel, { immediate: true })

  return {
    chartRef,
    loading,
    currentGeo,
    option,
    handleClick,
    resize,
    getInstance,
  }
}
