import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import type { GeoJson } from '@/components/maps/InkMap/geoLoader'
import type { RegionStat } from '@/api/region'
import type { MapMarker } from '@/components/maps/InkMap/layers/scatter'

// 隔离真实 fetch 与 ECharts 注册，只测状态机与 option 装配
vi.mock('@/components/maps/InkMap/geoLoader', () => ({
  mapName: (adcode: number) => `qilu_${adcode}`,
  loadMap: vi.fn(async (adcode: number) => stubGeo(adcode)),
  featureIndex: (geo: GeoJson) =>
    new Map(geo.features.map((f) => [f.properties.name, f.properties])),
}))

vi.mock('@/api/region', () => ({
  getRegionDetailStats: vi.fn(async () => []),
  getMapLandmarks: vi.fn(async () => []),
}))

import { useInkMap } from '@/components/maps/InkMap/useInkMap'
import { useMapStore } from '@/stores/map'

function stubGeo(adcode: number): GeoJson {
  const features =
    adcode === 370000
      ? [
          { properties: { adcode: 370100, name: '济南市' }, geometry: {} },
          { properties: { adcode: 370700, name: '潍坊市' }, geometry: {} },
        ]
      : [
          { properties: { adcode: 370702, name: '潍城区' }, geometry: {} },
          { properties: { adcode: 370703, name: '寒亭区' }, geometry: {} },
        ]
  return { type: 'FeatureCollection', features } as GeoJson
}

const regionStats: RegionStat[] = [
  { adcode: 370100, name: '济南市', center: [117.12, 36.65], entryCount: 1 },
  { adcode: 370700, name: '潍坊市', center: [119.16, 36.71], entryCount: 2 },
]

const markers: MapMarker[] = [
  { id: 1, adcode: 370703, name: '杨家埠木版年画', value: [119.21, 36.78], featured: true },
]

function setup(mode: 'bubble' | 'scatter' | 'region' = 'bubble', extra: { highlight?: boolean } = {}) {
  const emit = vi.fn()
  const composable = useInkMap({ mode, markers, regionStats, ...extra }, emit)
  return { emit, ...composable }
}

describe('useInkMap 状态机', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  it('首屏注册省级地图并输出气泡 option', async () => {
    const map = setup()
    await vi.waitFor(() => expect(map.currentGeo.value).not.toBeNull())
    const geo = map.option.value.geo as { map: string }
    expect(geo.map).toBe('qilu_370000')
    const series = map.option.value.series as unknown[]
    expect(series).toHaveLength(1)
    expect(series[0]).toMatchObject({ type: 'scatter', coordinateSystem: 'geo' })
  })

  it('省级点击市 → 下钻并加载市界', async () => {
    const map = setup()
    const store = useMapStore()
    await vi.waitFor(() => expect(map.currentGeo.value).not.toBeNull())

    map.handleClick({ componentType: 'geo', name: '潍坊市' })
    await Promise.resolve() // 下钻在微任务里执行
    expect(store.level).toBe('city')
    expect(store.currentAdcode).toBe(370700)

    await vi.waitFor(() => {
      const geo = map.option.value.geo as { map: string }
      expect(geo.map).toBe('qilu_370700')
    })
    expect(store.breadcrumb.map((c) => c.name)).toEqual(['山东省', '潍坊市'])
  })

  it('市级点击区 → 区级并保留市界，标记按前缀过滤', async () => {
    const map = setup('scatter')
    const store = useMapStore()
    await vi.waitFor(() => expect(map.currentGeo.value).not.toBeNull())

    map.handleClick({ componentType: 'geo', name: '潍坊市' })
    // 必须等 GeoJSON 真正落地（option 的 map 名是同步派生，加载未完也会变）
    await vi.waitFor(() =>
      expect(map.currentGeo.value?.features.some((f) => f.properties.name === '寒亭区')).toBe(true),
    )
    map.handleClick({ componentType: 'geo', name: '寒亭区' })
    await Promise.resolve() // 下钻在微任务里执行

    expect(store.level).toBe('district')
    const geo = map.option.value.geo as { map: string }
    expect(geo.map).toBe('qilu_370700') // 区级别不重新加载边界
    const series = (map.option.value.series ?? []) as { data?: unknown[] }[]
    const allPoints = series.flatMap((s) => s.data ?? [])
    expect(allPoints.length).toBeGreaterThan(0)
  })

  it('标记点击上抛 marker-click，不触发下钻', async () => {
    const map = setup('scatter')
    await vi.waitFor(() => expect(map.currentGeo.value).not.toBeNull())
    const store = useMapStore()

    map.handleClick({ componentType: 'series', data: { marker: markers[0] } })
    expect(map.emit).toHaveBeenCalledWith('marker-click', markers[0])
    expect(store.level).toBe('province')
  })

  it('高亮模式：选中市后地图锁定省界，并以 regions 高亮该市', async () => {
    const map = setup('bubble', { highlight: true })
    const store = useMapStore()
    await vi.waitFor(() => expect(map.currentGeo.value).not.toBeNull())

    map.handleClick({ componentType: 'geo', name: '潍坊市' })
    await Promise.resolve() // 下钻在微任务里执行
    expect(store.level).toBe('city')
    expect(store.currentAdcode).toBe(370700)

    await vi.waitFor(() => expect(map.option.value.geo).toBeTruthy())
    const geo = map.option.value.geo as {
      map: string
      regions?: { name: string; itemStyle?: Record<string, unknown> }[]
    }
    // 边界始终是省域，不切到市界
    expect(geo.map).toBe('qilu_370000')
    // 选中市出现在 regions 高亮列表中
    const highlighted = geo.regions?.find((r) => r.name === '潍坊市')
    expect(highlighted?.itemStyle).toBeTruthy()
    // 选中市后不再叠加条目气泡/标记圆圈
    expect(map.option.value.series).toHaveLength(0)

    // 再点另一个市：替换选中而非追加面包屑
    map.handleClick({ componentType: 'geo', name: '济南市' })
    await Promise.resolve()
    expect(store.level).toBe('city')
    expect(store.breadcrumb.map((c) => c.name)).toEqual(['山东省', '济南市'])
    expect(store.currentAdcode).toBe(370100)
  })

  it('readonly 下区域点击不改变层级', async () => {
    const emit = vi.fn()
    const map = useInkMap({ mode: 'bubble', markers, regionStats, readonly: true }, emit)
    await vi.waitFor(() => expect(map.currentGeo.value).not.toBeNull())
    const store = useMapStore()

    map.handleClick({ componentType: 'geo', name: '潍坊市' })
    expect(store.level).toBe('province')
    expect(emit).not.toHaveBeenCalledWith('region-click', expect.anything())
  })
})
