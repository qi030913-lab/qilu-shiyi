// 水墨地图主题：所有色值取自 tokens.inkMapPalette，五层视觉中的②③④层在此收口
import { inkMapPalette, fontFamily, colors } from '@/styles/tokens'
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

export const inkTooltip = {
  trigger: 'item',
  backgroundColor: inkMapPalette.tooltipBg,
  borderColor: inkMapPalette.tooltipBorder,
  borderWidth: 1,
  padding: [10, 14],
  textStyle: { color: inkMapPalette.text, fontSize: 13, fontFamily: fontFamily.sans },
  extraCssText: 'border-radius:10px;box-shadow:0 8px 24px rgba(28,43,51,.14);',
} as const

/** geo 组件：墨色边界 + shadowBlur 墨晕 + 悬停晕开（第③层） */
export function buildGeoOption(
  mapName: string,
  stats: RegionStat[],
  maxCount: number,
): GeoComponentOption {
  return {
    map: mapName,
    roam: true,
    zoom: 1.08,
    scaleLimit: { min: 0.8, max: 6 },
    layoutCenter: ['50%', '52%'],
    layoutSize: '96%',
    label: {
      show: true,
      color: inkMapPalette.label,
      fontSize: 11,
      fontFamily: fontFamily.sans,
      textBorderColor: 'rgba(253,251,245,0.85)',
      textBorderWidth: 2,
    },
    itemStyle: {
      areaColor: inkMapPalette.regionFill,
      borderColor: inkMapPalette.border,
      borderWidth: 1.1,
      shadowColor: 'rgba(31,85,122,0.32)',
      shadowBlur: 14,
      shadowOffsetY: 5,
    },
    emphasis: {
      label: { show: true, fontWeight: 600, color: colors.primary[800] },
      itemStyle: {
        areaColor: inkMapPalette.regionFillEmphasis,
        borderColor: inkMapPalette.borderEmphasis,
        borderWidth: 1.8,
        shadowColor: 'rgba(31,85,122,0.5)',
        shadowBlur: 26,
      },
    },
    select: {
      label: { color: colors.primary[900], fontWeight: 600 },
      itemStyle: { areaColor: inkMapPalette.regionFillEmphasis },
    },
    // 第②层：按条目密度逐区着色
    regions: stats.map((s) => ({
      name: s.name,
      itemStyle: { areaColor: regionFill(maxCount ? s.entryCount / maxCount : 0) },
    })),
  } as GeoComponentOption
}
