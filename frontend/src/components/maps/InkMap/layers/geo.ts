// 第②③层：区域填充 + 墨色边界，geo 组件构建入口
import type { GeoComponentOption } from 'echarts/components'
import type { RegionStat } from '@/api/region'
import { buildGeoOption } from '../inkTheme'
import { mapName } from '../geoLoader'

export function buildGeoLayer(
  adcode: number,
  stats: RegionStat[],
  pageStyle = false,
): GeoComponentOption {
  const maxCount = Math.max(1, ...stats.map((s) => s.entryCount))
  return buildGeoOption(mapName(adcode), stats, maxCount, pageStyle)
}
