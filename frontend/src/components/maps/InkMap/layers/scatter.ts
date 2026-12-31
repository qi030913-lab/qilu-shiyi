// 第④层：标记/气泡 series 构建器，挂载在 geo 坐标系上
import type { ScatterSeriesOption, EffectScatterSeriesOption } from 'echarts/charts'
import { inkMapPalette, fontFamily } from '@/styles/tokens'
import { densityColor } from '../inkTheme'

export interface MapMarker {
  id?: number
  adcode?: number
  name: string
  value: [number, number] // [lng, lat] WGS-84
  count?: number
  featured?: boolean
  regionName?: string
}

type Series = ScatterSeriesOption | EffectScatterSeriesOption

const baseTooltip = {
  fontFamily: fontFamily.sans,
}

/** 密度气泡：symbolSize 随条目数变化；地图页档走半透墨青，避免压住市名 */
export function buildBubbleSeries(
  markers: MapMarker[],
  maxCount: number,
  translucent = false,
): ScatterSeriesOption {
  return {
    name: '密度气泡',
    type: 'scatter',
    coordinateSystem: 'geo',
    data: markers.map((m) => ({
      name: m.name,
      value: [...m.value, m.count ?? 1],
      marker: m,
    })),
    symbolSize: (val) => {
      const ratio = maxCount ? (val[2] as number) / maxCount : 0
      return 10 + Math.sqrt(ratio) * 26
    },
    itemStyle: {
      color: translucent
        ? 'rgba(47,109,150,0.5)'
        : (params) => {
            const ratio = maxCount ? (params.value as number[])[2] / maxCount : 0
            return densityColor(ratio)
          },
      borderColor: translucent ? 'rgba(255,255,255,0.85)' : inkMapPalette.border,
      borderWidth: 1,
      opacity: 0.82,
    },
    emphasis: {
      itemStyle: { opacity: 1, shadowBlur: 18, shadowColor: 'rgba(31,85,122,0.45)' },
      label: { show: true, formatter: '{b}', position: 'top', ...baseTooltip, color: inkMapPalette.label },
    },
    label: { show: false },
    z: 30,
  }
}

/** 朱砂标记：精选条目不落涟漪，普通条目为静点 */
export function buildMarkerSeries(markers: MapMarker[]): Series[] {
  const featured = markers.filter((m) => m.featured)
  const ordinary = markers.filter((m) => !m.featured)

  const ordinarySeries: ScatterSeriesOption = {
    name: '文化条目',
    type: 'scatter',
    coordinateSystem: 'geo',
    data: ordinary.map((m) => ({ name: m.name, value: m.value, marker: m })),
    symbolSize: 9,
    itemStyle: { color: inkMapPalette.marker, borderColor: '#fff', borderWidth: 1.2, opacity: 0.9 },
    emphasis: { scale: 1.5, itemStyle: { shadowBlur: 14, shadowColor: 'rgba(200,64,47,.5)' } },
    z: 30,
  }

  const featuredSeries: EffectScatterSeriesOption = {
    name: '精选条目',
    type: 'effectScatter',
    coordinateSystem: 'geo',
    data: featured.map((m) => ({ name: m.name, value: m.value, marker: m })),
    symbolSize: 12,
    rippleEffect: { brushType: 'stroke', scale: 3.2, period: 4 },
    itemStyle: { color: inkMapPalette.marker, shadowBlur: 10, shadowColor: 'rgba(200,64,47,.6)' },
    label: {
      show: true,
      position: 'right',
      formatter: '{b}',
      color: inkMapPalette.label,
      fontSize: 11,
      fontFamily: fontFamily.sans,
      textBorderColor: 'rgba(253,251,245,.9)',
      textBorderWidth: 2,
    },
    z: 40,
  }

  return featured.length ? [ordinarySeries, featuredSeries] : [ordinarySeries]
}
