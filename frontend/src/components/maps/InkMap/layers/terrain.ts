// 第③层地形贴图的像素路径：ECharts 投影 → SVG path（泡沫 / 厚度 / 裁剪贴图共用）
// 思路：convertToPixel 复用 ECharts 自己的 geo 投影结果，贴图与边界天然像素级对齐
import type { EChartsType } from 'echarts/core'
import type { GeoJson } from '../geoLoader'

export interface TerrainPaths {
  /** 全部市界合并 path：fill 时自然并成省域实心，stroke 时内部边界被贴图盖住、只露出海岸泡沫 */
  outline: string
  /** 各市独立 path（预留：市界描边 / 单市高亮遮罩） */
  cities: { name: string; d: string }[]
}

type Ring = number[][]

/** 环抽稀：超过阈值隔点采样，控制 convertToPixel 调用量 */
function decimate(ring: Ring, max = 600): Ring {
  if (ring.length <= max) return ring
  const stride = Math.ceil(ring.length / max)
  const out: Ring = []
  for (let i = 0; i < ring.length; i += stride) out.push(ring[i])
  return out
}

function polygonRings(geometry: unknown): Ring[][] {
  if (!geometry || typeof geometry !== 'object') return []
  const g = geometry as { type?: string; coordinates?: unknown }
  if (g.type === 'Polygon') return [g.coordinates as Ring[]]
  if (g.type === 'MultiPolygon') return g.coordinates as Ring[][]
  return []
}

function ringsToPath(chart: EChartsType, rings: Ring[][]): string {
  let d = ''
  for (const poly of rings) {
    for (const ring of poly) {
      const pts = decimate(ring)
        .map(([lng, lat]) => chart.convertToPixel({ geoIndex: 0 }, [lng, lat]))
        .filter(
          (p): p is [number, number] =>
            Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]),
        )
      if (pts.length < 3) continue
      d += `M${pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`
    }
  }
  return d
}

export function buildTerrainPaths(chart: EChartsType, geo: GeoJson): TerrainPaths {
  const cities: { name: string; d: string }[] = []
  for (const f of geo.features) {
    const d = ringsToPath(chart, polygonRings(f.geometry))
    if (d) cities.push({ name: f.properties.name, d })
  }
  return { outline: cities.map((c) => c.d).join(''), cities }
}
