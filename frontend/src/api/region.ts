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

export const getRegionDetailStats = (adcode: number) =>
  request<RegionStat[]>('GET', `/regions/${adcode}/stats`)
