// 第②③层：区块填充 + 墨色边界，geo 组件构建入口
import type { GeoComponentOption } from 'echarts/components'
import { buildGeoOption } from '../inkTheme'
import { mapName } from '../geoLoader'

export function buildGeoLayer(
  adcode: number,
  pageStyle = false,
  textureMode = false,
  satelliteMode = false,
): GeoComponentOption {
  return buildGeoOption(mapName(adcode), pageStyle, textureMode, satelliteMode)
}
