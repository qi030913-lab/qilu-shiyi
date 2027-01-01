import { request } from './client'
import type { MapLandmark, Region } from '@/types'

export interface RegionStat {
  adcode: number
  name: string
  center: [number, number]
  entryCount: number
}

export const getRegions = (parentAdcode = 370000) =>
  request<Region[]>('GET', '/regions', { parentAdcode })

export const getRegionStats = () => request<RegionStat[]>('GET', '/regions/stats')

export const getRegionChildren = (adcode: number) =>
  request<Region[]>('GET', `/regions/${adcode}/children`)

export interface RegionTown {
  name: string
  entryCount: number
}

// 乡镇/村地名选项：一期由区县条目原始地名聚合派生，二期词表导入后仅换后端数据源
export const getRegionTowns = (adcode: number) =>
  request<RegionTown[]>('GET', `/regions/${adcode}/towns`)

export const getRegionDetailStats = (adcode: number) =>
  request<RegionStat[]>('GET', `/regions/${adcode}/stats`)

// 启用中的城市代表图标（地图点景）：首页/文化地图/作品页/条目详情迷你地图共用
export const getMapLandmarks = () => request<MapLandmark[]>('GET', '/regions/landmarks')
