// 地图组件运营 mock 内存池：城市代表图标（点景插画）配置，刷新页面即重置。
// 与后端 apps/geo.CityLandmark + apps/console/landmarks.py 同构；默认 12 条与 seed_landmarks 一致。
import type { ConsoleMapLandmark, MapLandmark } from '@/types'
import { mockRegions } from './regions'

let landmarkSeq = 9100

export function nextLandmarkId(): number {
  return ++landmarkSeq
}

function cityNameOf(adcode: number): string {
  return mockRegions.find((r) => r.adcode === adcode)?.name ?? ''
}

function seed(
  id: number,
  adcode: number,
  name: string,
  presetKey: string,
  showOnDesktop: boolean,
  showOnMobile: boolean,
  labelPosDesk: string,
  labelPosMobile: string,
  sortOrder: number,
): ConsoleMapLandmark {
  return {
    id,
    adcode,
    cityName: cityNameOf(adcode),
    name,
    presetKey,
    imageId: null,
    imageUrl: null,
    showOnDesktop,
    showOnMobile,
    labelPosDesk,
    labelPosMobile,
    sortOrder,
    isActive: true,
    updatedAt: '2026-01-01T00:00:00.000Z',
  }
}

export const mockMapLandmarks: ConsoleMapLandmark[] = [
  seed(9001, 370100, '泉城大殿', 'hall', true, true, 'top', 'bottom', 0),
  seed(9002, 370600, '滨海天际线', 'skyline', true, false, '', '', 0),
  seed(9003, 370200, '海上红阁', 'red-pavilion', true, true, '', '', 0),
  seed(9004, 370900, '泰山古寺', 'temple', true, false, 'right', '', 0),
  seed(9005, 370800, '先贤石像', 'statue', true, true, '', '', 0),
  seed(9006, 371300, '沂蒙院落', 'courtyard', true, true, '', '', 0),
  seed(9007, 371100, '胶东石屋', 'village', true, true, '', '', 0),
  seed(9008, 371600, '河畔小亭', 'pavilion', false, true, '', 'top', 0),
  seed(9009, 370300, '龙山黑陶', 'pottery', false, true, '', '', 0),
  seed(9010, 370600, '烟台灯塔', 'lighthouse', false, true, '', 'top', 1),
  seed(9011, 370900, '五岳独尊', 'monument', false, true, '', 'left', 1),
  seed(9012, 371700, '曹州牡丹', 'peony', false, true, '', '', 0),
]

export function findMockLandmark(id: number): ConsoleMapLandmark | undefined {
  return mockMapLandmarks.find((l) => l.id === id)
}

export function toPublicLandmark(row: ConsoleMapLandmark): MapLandmark {
  return {
    adcode: row.adcode,
    cityName: row.cityName,
    name: row.name,
    presetKey: row.presetKey,
    imageUrl: row.imageUrl,
    showOnDesktop: row.showOnDesktop,
    showOnMobile: row.showOnMobile,
    labelPosDesk: row.labelPosDesk,
    labelPosMobile: row.labelPosMobile,
    sortOrder: row.sortOrder,
  }
}

/** 公开端点：仅启用记录，按城市 adcode → 排序 → id（与后端 order_by 一致） */
export function publicMockLandmarks(): MapLandmark[] {
  return mockMapLandmarks
    .filter((row) => row.isActive)
    .slice()
    .sort((a, b) => a.adcode - b.adcode || a.sortOrder - b.sortOrder || a.id - b.id)
    .map(toPublicLandmark)
}

export function listMockLandmarks(cityAdcode?: number): ConsoleMapLandmark[] {
  return mockMapLandmarks
    .filter((row) => !cityAdcode || row.adcode === cityAdcode)
    .slice()
    .sort((a, b) => a.adcode - b.adcode || a.sortOrder - b.sortOrder || a.id - b.id)
}
