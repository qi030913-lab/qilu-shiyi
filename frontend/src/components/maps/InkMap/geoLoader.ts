// GeoJSON 懒加载与 registerMap 缓存：下钻到哪一级才拉哪一级的边界
import * as echarts from 'echarts/core'

export interface GeoFeatureProps {
  adcode: number
  name: string
  level?: string
  center?: [number, number]
  centroid?: [number, number]
  childrenNum?: number
}

export interface GeoFeature {
  type: 'Feature'
  properties: GeoFeatureProps
  geometry: unknown
}

export interface GeoJson {
  type: 'FeatureCollection'
  features: GeoFeature[]
}

const geoCache = new Map<number, GeoJson>()
const registered = new Set<string>()

export function mapName(adcode: number): string {
  return `qilu_${adcode}`
}

/** 拉取并注册边界，返回 GeoJSON；重复调用走内存缓存 */
export async function loadMap(adcode: number): Promise<GeoJson> {
  const cached = geoCache.get(adcode)
  if (cached) {
    register(adcode, cached)
    return cached
  }
  const resp = await fetch(`${import.meta.env.BASE_URL}geo/${adcode}_full.json`)
  if (!resp.ok) throw new Error(`GeoJSON 加载失败：${adcode} (${resp.status})`)
  const geo = (await resp.json()) as GeoJson
  geoCache.set(adcode, geo)
  register(adcode, geo)
  return geo
}

function register(adcode: number, geo: GeoJson): void {
  const name = mapName(adcode)
  if (!registered.has(name)) {
    echarts.registerMap(name, geo as never)
    registered.add(name)
  }
}

/** 当前边界内的要素索引：名称 → 属性，供点击事件反查 adcode */
export function featureIndex(geo: GeoJson): Map<string, GeoFeatureProps> {
  return new Map(geo.features.map((f) => [f.properties.name, f.properties]))
}

export function clearGeoCache(): void {
  geoCache.clear()
  registered.clear()
}
