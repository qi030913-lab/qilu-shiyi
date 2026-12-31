// 水墨地图主题：所有色值取自 tokens.inkMapPalette，五层视觉中的②③④层在此收口
import { inkMapPalette, fontFamily } from '@/styles/tokens'
import type { GeoComponentOption } from 'echarts/components'
import type { RegionStat } from '@/api/region'

/** 密度色阶：浅青绿 → 深墨青，模拟墨色浓淡（替代 visualMap，配合自定义 HTML 图例） */
const DENSITY_STOPS = inkMapPalette.bubble

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** 0~1 密度映射到五色阶（分段，保持水墨套色感而非连续渐变） */
export function densityColor(ratio: number): string {
  const clamped = Math.max(0, Math.min(1, ratio))
  const index = Math.min(DENSITY_STOPS.length - 1, Math.floor(clamped * DENSITY_STOPS.length))
  return DENSITY_STOPS[index]
}

/** 带透明度的区域填充，让 CSS 宣纸纹理透上来 */
export function regionFill(ratio: number, alpha = 0.38): string {
  const [r, g, b] = hexToRgb(densityColor(ratio))
  return `rgba(${r},${g},${b},${alpha})`
}

/** 青绿山水档区块填充：浅苔绿 → 深青玉，弱化数值色差，对齐静态高保真版 qlMapTheme.regionFill */
export function landscapeFill(ratio: number): string {
  const t = Math.max(0, Math.min(1, ratio)) * 0.55
  const r = Math.round(112 - t * 58)
  const g = Math.round(160 - t * 52)
  const b = Math.round(138 - t * 40)
  return `rgba(${r}, ${g}, ${b}, ${0.86 + t * 0.1})`
}

/** 地图页档区块填充：更浅的苔绿半透，让舞台远山透出（qlMapTheme.regionColor 非卫星档） */
export function pageRegionFill(ratio: number): string {
  const t = Math.max(0, Math.min(1, ratio))
  const r = Math.round(201 - t * 118)
  const g = Math.round(226 - t * 72)
  const b = Math.round(201 - t * 61)
  return `rgba(${r}, ${g}, ${b}, ${0.62 + t * 0.26})`
}

export const inkTooltip = {
  trigger: 'item',
  backgroundColor: inkMapPalette.tooltipBg,
  borderColor: inkMapPalette.tooltipBorder,
  borderWidth: 1,
  padding: [10, 14],
  textStyle: { color: inkMapPalette.text, fontSize: 13, fontFamily: fontFamily.sans },
  extraCssText: 'border-radius:10px;box-shadow:0 8px 24px rgba(28,43,51,.14);',
} as const

/** geo 组件：茶金发光边界 + 青绿区块（对齐静态高保真版首页/地图页原型）
 *  pageStyle=true 走地图页档：暗绿市名 + 白描影 + 浅苔绿区块 */
export function buildGeoOption(
  mapName: string,
  stats: RegionStat[],
  maxCount: number,
  pageStyle = false,
): GeoComponentOption {
  return {
    map: mapName,
    roam: true,
    scaleLimit: { min: 0.8, max: 6 },
    layoutCenter: pageStyle ? ['50%', '52%'] : ['50%', '50%'],
    layoutSize: pageStyle ? '96%' : '102%',
    label: {
      show: true,
      color: pageStyle ? '#234b43' : '#ffffff',
      fontSize: 12.5,
      fontWeight: 700,
      fontFamily: fontFamily.sans,
      formatter: (p: { name: string }) => p.name.replace(/市$/, ''),
      textShadowColor: pageStyle ? 'rgba(255,255,255,0.95)' : 'rgba(21,58,52,0.65)',
      textShadowBlur: pageStyle ? 5 : 4,
    },
    itemStyle: {
      areaColor: inkMapPalette.regionFill,
      borderColor: 'rgba(185,138,72,0.9)',
      borderWidth: 1.4,
      shadowColor: 'rgba(185,138,72,0.45)',
      shadowBlur: 8,
      shadowOffsetY: 3,
    },
    emphasis: {
      label: { show: true, fontWeight: 800, color: '#163d36' },
      itemStyle: {
        areaColor: 'rgba(38,105,92,0.82)',
        borderColor: 'rgba(185,138,72,1)',
        borderWidth: 1.8,
        shadowColor: 'rgba(185,138,72,0.55)',
        shadowBlur: 14,
      },
    },
    select: {
      label: { color: '#163d36', fontWeight: 800 },
      itemStyle: { areaColor: 'rgba(38,105,92,0.82)' },
    },
    // 第②层：按条目密度逐区着色（青绿山水色阶）
    regions: stats.map((s) => ({
      name: s.name,
      itemStyle: {
        areaColor: (pageStyle ? pageRegionFill : landscapeFill)(
          maxCount ? s.entryCount / maxCount : 0,
        ),
      },
    })),
  } as GeoComponentOption
}
