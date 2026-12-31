import { request } from './client'
import type { Region } from '@/types'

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
