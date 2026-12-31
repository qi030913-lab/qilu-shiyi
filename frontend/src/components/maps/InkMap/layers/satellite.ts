// 卫星图层：等经纬影像（线性经纬重采样）与 ECharts geo 默认投影（线性经纬 + aspectScale）
// 同构，因此影像像素坐标 → 图表像素坐标是精确仿射。这里用 convertToPixel 采样网格做
// 最小二乘拟合，产 SVG transform matrix，与地形贴图层共用"投影结果即像素路径"的思路。
import type { EChartsType } from 'echarts/core'

/** 影像覆盖的经纬度范围（scripts/fetch_satellite.py 产出，与 satellite-texture.jpg 一一对应） */
export const SATELLITE_BOUNDS = {
  west: 114.63925,
  south: 34.19735,
  east: 122.8958,
  north: 38.58193,
} as const

/** satellite-texture.jpg 像素尺寸 */
export const SATELLITE_TEXTURE_SIZE = { width: 2048, height: 1284 } as const

interface Sample {
  u: number
  v: number
  x: number
  y: number
}

/** 解 3x3 正规方程（带列主元 Gauss-Jordan），无解返回 null */
function solve3(m: number[][], rhs: number[]): number[] | null {
  const a = m.map((row, i) => [...row, rhs[i]])
  for (let col = 0; col < 3; col++) {
    let pivot = col
    for (let row = col + 1; row < 3; row++) {
      if (Math.abs(a[row][col]) > Math.abs(a[pivot][col])) pivot = row
    }
    if (Math.abs(a[pivot][col]) < 1e-10) return null
    ;[a[col], a[pivot]] = [a[pivot], a[col]]
    for (let row = 0; row < 3; row++) {
      if (row === col) continue
      const factor = a[row][col] / a[col][col]
      for (let k = col; k < 4; k++) a[row][k] -= factor * a[col][k]
    }
  }
  // Gauss-Jordan 结束后每行形如 [d,0,0,rhs]，解 = rhs / 对角元
  return [a[0][3] / a[0][0], a[1][3] / a[1][1], a[2][3] / a[2][2]]
}

/** 最小二乘拟合 x = a·u + b·v + c，y = d·u + e·v + f */
export function fitAffine(samples: Sample[]): [number, number, number, number, number, number] | null {
  if (samples.length < 3) return null
  let suu = 0, suv = 0, svv = 0, su = 0, sv = 0, n = 0
  let sux = 0, svx = 0, sx = 0, suy = 0, svy = 0, sy = 0
  for (const s of samples) {
    suu += s.u * s.u
    suv += s.u * s.v
    svv += s.v * s.v
    su += s.u
    sv += s.v
    n += 1
    sux += s.u * s.x
    svx += s.v * s.x
    sx += s.x
    suy += s.u * s.y
    svy += s.v * s.y
    sy += s.y
  }
  const m = [
    [suu, suv, su],
    [suv, svv, sv],
    [su, sv, n],
  ]
  const xs = solve3(m, [sux, svx, sx])
  const ys = solve3(m, [suy, svy, sy])
  if (!xs || !ys) return null
  return [xs[0], xs[1], xs[2], ys[0], ys[1], ys[2]]
}

/**
 * 影像 → 图表像素的 SVG transform matrix。
 * 对省域 bbox 内 5×4 网格采样 convertToPixel，等经纬影像 v 轴顶部为北。
 */
export function satelliteMatrix(chart: EChartsType, width: number, height: number): string {
  const { west, south, east, north } = SATELLITE_BOUNDS
  const cols = 5
  const rows = 4
  const samples: Sample[] = []
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const lon = west + ((east - west) * i) / (cols - 1)
      const lat = north - ((north - south) * j) / (rows - 1)
      const u = (width * i) / (cols - 1)
      const v = (height * j) / (rows - 1)
      const p = chart.convertToPixel({ geoIndex: 0 }, [lon, lat])
      if (Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])) {
        samples.push({ u, v, x: p[0], y: p[1] })
      }
    }
  }
  const fit = fitAffine(samples)
  if (!fit) return ''
  // SVG matrix(m11 m12 m21 m22 dx dy)：x' = m11·u + m21·v + dx，y' = m12·u + m22·v + dy
  const [a, b, c, d, e, f] = fit
  return `matrix(${a.toFixed(6)} ${d.toFixed(6)} ${b.toFixed(6)} ${e.toFixed(6)} ${c.toFixed(6)} ${f.toFixed(6)})`
}
