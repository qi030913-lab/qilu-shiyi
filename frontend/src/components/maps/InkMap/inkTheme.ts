// 水墨地图主题：所有色值取自 tokens.inkMapPalette，五层视觉中的②③④层在此收口
import { inkMapPalette, fontFamily } from '@/styles/tokens'
import type { GeoComponentOption } from 'echarts/components'

/** 密度色阶：浅青绿 → 深墨青（气泡用；区块底色已改为统一单色，不再按条目密度着色） */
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

/** 统一区块底色：首页档（青绿山水）/ 地图页档（浅苔绿半透，让舞台远山透出） */
const REGION_FILL_LANDSCAPE = 'rgba(112, 160, 138, 0.86)'
const REGION_FILL_PAGE = 'rgba(201, 226, 201, 0.62)'

/** 区块统一底色：所有行政区同色，不随条目密度变化（避免济南/泰安等条目集中区出现深色斑块） */
export function regionFillBase(pageStyle = false): string {
  return pageStyle ? REGION_FILL_PAGE : REGION_FILL_LANDSCAPE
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

/** geo 组件：茶金发光边界 + 统一青绿区块（对齐静态高保真版首页/地图页原型）
 *  pageStyle=true 走地图页档：暗绿市名 + 白描影 + 浅苔绿区块
 *  textureMode=true 走贴图档（首页省域 + SVG 地形贴图）：区块近乎透明 + 细白市界，交互层悬空在贴图之上
 *  satelliteMode=true 走卫星档（贴图档变体，SVG 卫星影像垫底）：区块透底 + 亮白市界 + 深色描影市名 */
export function buildGeoOption(
  mapName: string,
  pageStyle = false,
  textureMode = false,
  satelliteMode = false,
): GeoComponentOption {
  const satTexture = textureMode && satelliteMode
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
      textShadowColor: satTexture ? 'rgba(4, 26, 44, 0.9)' : pageStyle ? 'rgba(255,255,255,0.95)' : 'rgba(21,58,52,0.65)',
      textShadowBlur: satTexture ? 6 : pageStyle ? 5 : 4,
    },
    itemStyle: textureMode
      ? {
          areaColor: satTexture ? 'rgba(16, 48, 60, 0.08)' : 'rgba(118, 166, 130, 0.16)',
          borderColor: satTexture ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.65)',
          borderWidth: satTexture ? 1.2 : 1,
        }
      : {
          // 统一底色：所有区域同色，不按条目数分档
          areaColor: regionFillBase(pageStyle),
          borderColor: 'rgba(185,138,72,0.9)',
          borderWidth: 1.4,
          shadowColor: 'rgba(185,138,72,0.45)',
          shadowBlur: 8,
          shadowOffsetY: 3,
        },
    emphasis: {
      label: { show: true, fontWeight: 800, color: '#163d36' },
      itemStyle: textureMode
        ? {
            areaColor: 'rgba(255,255,255,0.24)',
            borderColor: 'rgba(255,255,255,0.95)',
            borderWidth: 1.4,
          }
        : {
            areaColor: 'rgba(38,105,92,0.82)',
            borderColor: 'rgba(185,138,72,1)',
            borderWidth: 1.8,
            shadowColor: 'rgba(185,138,72,0.55)',
            shadowBlur: 14,
          },
    },
    select: {
      label: { color: '#163d36', fontWeight: 800 },
      itemStyle: {
        areaColor: textureMode ? 'rgba(255,255,255,0.24)' : 'rgba(38,105,92,0.82)',
      },
    },
  } as GeoComponentOption
}
