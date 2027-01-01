// 第④层（首页/文化地图/作品页/条目详情迷你地图共用）：齐鲁点景插画——
// 图标可来自内置图库（presetKey）或后台自定义上传（imageUrl），居中于市质心，市名挂在图标下方。
// 数据源：GET /regions/landmarks（控制台「地图组件运营」维护，16 地市均可自定义），
// 经 stores/landmark 缓存为 ResolvedLandmark；接口不可用时回落下面的内置默认（DEFAULT_MAP_LANDMARKS）。
import type { EffectScatterSeriesOption, ScatterSeriesOption } from 'echarts/charts'
import type { MapLandmark } from '@/types'
import hall from '@/assets/images/landmarks/landmark-hall.png'
import skyline from '@/assets/images/landmarks/landmark-skyline.png'
import redPavilion from '@/assets/images/landmarks/landmark-red-pavilion.png'
import temple from '@/assets/images/landmarks/landmark-temple.png'
import statue from '@/assets/images/landmarks/landmark-statue.png'
import courtyard from '@/assets/images/landmarks/landmark-courtyard.png'
import village from '@/assets/images/landmarks/landmark-village.png'
import pavilion from '@/assets/images/landmarks/landmark-pavilion.png'
import pottery from '@/assets/images/landmarks/landmark-pottery.png'
import lighthouse from '@/assets/images/landmarks/landmark-lighthouse.png'
import monument from '@/assets/images/landmarks/landmark-monument.png'
import peony from '@/assets/images/landmarks/landmark-peony.png'
import pagoda from '@/assets/images/landmarks/landmark-pagoda.png'

export interface LandmarkPreset {
  key: string
  label: string
  img: string
}

// 内置地标图库：key 与后端 apps/geo/landmarks.py 的 LANDMARK_PRESETS 逐键同构
export const LANDMARK_PRESETS: LandmarkPreset[] = [
  { key: 'hall', label: '泉城大殿', img: hall },
  { key: 'skyline', label: '滨海天际线', img: skyline },
  { key: 'red-pavilion', label: '海上红阁', img: redPavilion },
  { key: 'temple', label: '泰山古寺', img: temple },
  { key: 'statue', label: '先贤石像', img: statue },
  { key: 'courtyard', label: '沂蒙院落', img: courtyard },
  { key: 'village', label: '胶东石屋', img: village },
  { key: 'pavilion', label: '河畔小亭', img: pavilion },
  { key: 'pottery', label: '龙山黑陶', img: pottery },
  { key: 'lighthouse', label: '烟台灯塔', img: lighthouse },
  { key: 'monument', label: '五岳独尊', img: monument },
  { key: 'peony', label: '曹州牡丹', img: peony },
  { key: 'pagoda', label: '古塔', img: pagoda },
]

export const LANDMARK_PRESET_IMAGES: Record<string, string> = Object.fromEntries(
  LANDMARK_PRESETS.map((p) => [p.key, p.img]),
)

// 前端消费的已解析地标：图标已落到可用 URL，city 与 centroids.json 的市名一致
export interface ResolvedLandmark {
  adcode: number
  city: string
  name: string
  img: string
  showOnDesktop: boolean
  showOnMobile: boolean
  labelPosDesk?: string
  labelPosMobile?: string
}

/** 接口记录 → 可绘制地标：自定义图优先，内置图键回落；无可用图标（脏数据）的项剔除 */
export function resolveLandmarks(rows: MapLandmark[]): ResolvedLandmark[] {
  return rows
    .map((row): ResolvedLandmark | null => {
      const img = row.imageUrl || LANDMARK_PRESET_IMAGES[row.presetKey] || ''
      if (!img) return null
      return {
        adcode: row.adcode,
        city: row.cityName,
        name: row.name,
        img,
        showOnDesktop: row.showOnDesktop,
        showOnMobile: row.showOnMobile,
        labelPosDesk: row.labelPosDesk || undefined,
        labelPosMobile: row.labelPosMobile || undefined,
      }
    })
    .filter((item): item is ResolvedLandmark => item !== null)
}

// 内置默认：与原 HOME_LANDMARKS 逐条同构（9 个城市 12 条），兼作接口不可用时的兜底；
// 首次部署由 seed_landmarks 写入数据库后以接口数据为准。
export const DEFAULT_MAP_LANDMARKS: MapLandmark[] = [
  { adcode: 370100, cityName: '济南市', name: '泉城大殿', presetKey: 'hall', imageUrl: null, showOnDesktop: true, showOnMobile: true, labelPosDesk: 'top', labelPosMobile: 'bottom', sortOrder: 0 },
  { adcode: 370600, cityName: '烟台市', name: '滨海天际线', presetKey: 'skyline', imageUrl: null, showOnDesktop: true, showOnMobile: false, labelPosDesk: '', labelPosMobile: '', sortOrder: 0 },
  { adcode: 370200, cityName: '青岛市', name: '海上红阁', presetKey: 'red-pavilion', imageUrl: null, showOnDesktop: true, showOnMobile: true, labelPosDesk: '', labelPosMobile: '', sortOrder: 0 },
  { adcode: 370900, cityName: '泰安市', name: '泰山古寺', presetKey: 'temple', imageUrl: null, showOnDesktop: true, showOnMobile: false, labelPosDesk: 'right', labelPosMobile: '', sortOrder: 0 },
  { adcode: 370800, cityName: '济宁市', name: '先贤石像', presetKey: 'statue', imageUrl: null, showOnDesktop: true, showOnMobile: true, labelPosDesk: '', labelPosMobile: '', sortOrder: 0 },
  { adcode: 371300, cityName: '临沂市', name: '沂蒙院落', presetKey: 'courtyard', imageUrl: null, showOnDesktop: true, showOnMobile: true, labelPosDesk: '', labelPosMobile: '', sortOrder: 0 },
  { adcode: 371100, cityName: '日照市', name: '胶东石屋', presetKey: 'village', imageUrl: null, showOnDesktop: true, showOnMobile: true, labelPosDesk: '', labelPosMobile: '', sortOrder: 0 },
  { adcode: 371600, cityName: '滨州市', name: '河畔小亭', presetKey: 'pavilion', imageUrl: null, showOnDesktop: false, showOnMobile: true, labelPosDesk: '', labelPosMobile: 'top', sortOrder: 0 },
  { adcode: 370300, cityName: '淄博市', name: '龙山黑陶', presetKey: 'pottery', imageUrl: null, showOnDesktop: false, showOnMobile: true, labelPosDesk: '', labelPosMobile: '', sortOrder: 0 },
  { adcode: 370600, cityName: '烟台市', name: '烟台灯塔', presetKey: 'lighthouse', imageUrl: null, showOnDesktop: false, showOnMobile: true, labelPosDesk: '', labelPosMobile: 'top', sortOrder: 1 },
  { adcode: 370900, cityName: '泰安市', name: '五岳独尊', presetKey: 'monument', imageUrl: null, showOnDesktop: false, showOnMobile: true, labelPosDesk: '', labelPosMobile: 'left', sortOrder: 1 },
  { adcode: 371700, cityName: '菏泽市', name: '曹州牡丹', presetKey: 'peony', imageUrl: null, showOnDesktop: false, showOnMobile: true, labelPosDesk: '', labelPosMobile: '', sortOrder: 0 },
]

export type CentroidMap = Record<string, [number, number]>

let centroidPromise: Promise<CentroidMap> | null = null

/** 市质心（含 centroid 优先，回落 center），全局只拉一次 */
export function loadCentroids(): Promise<CentroidMap> {
  if (!centroidPromise) {
    centroidPromise = fetch(`${import.meta.env.BASE_URL}geo/centroids.json`)
      .then((r) => r.json())
      .then((list: { name: string; centroid?: [number, number]; center?: [number, number] }[]) => {
        const map: CentroidMap = {}
        for (const c of list) map[c.name] = c.centroid ?? c.center ?? [0, 0]
        return map
      })
  }
  return centroidPromise
}

function cityShort(name: string): string {
  return name.replace(/市$/, '')
}

/** 判断地标在当前端（桌面/窄屏）是否展示 */
function visibleOn(landmark: ResolvedLandmark, narrow: boolean): boolean {
  return narrow ? landmark.showOnMobile : landmark.showOnDesktop
}

/** 点景城市集合：geo 市名让位给图标下方标签，避免文字压在插画上 */
export function landmarkCities(
  landmarks: ResolvedLandmark[],
  centroids: CentroidMap,
  narrow: boolean,
): Set<string> {
  return new Set(
    landmarks
      .filter((lm) => centroids[lm.city] && visibleOn(lm, narrow))
      .map((lm) => lm.city),
  )
}

/** scale：插画整体缩放（首页 1；小卡片按地图尺寸传入，如 0.62），文字不低于 9px 保证可读 */
export function buildLandmarkSeries(
  landmarks: ResolvedLandmark[],
  centroids: CentroidMap,
  narrow: boolean,
  excludeCity = '',
  scale = 1,
): ScatterSeriesOption {
  const data = landmarks
    .filter((lm) => centroids[lm.city] && visibleOn(lm, narrow) && lm.city !== excludeCity)
    .map((lm) => {
      const item: Record<string, unknown> = {
        name: lm.name,
        city: lm.city,
        value: centroids[lm.city].slice(),
        symbol: `image://${lm.img}`,
      }
      const labelPos = narrow ? lm.labelPosMobile : lm.labelPosDesk
      if (labelPos) item.label = { position: labelPos }
      return item
    })

  return {
    name: '齐鲁点景',
    type: 'scatter',
    coordinateSystem: 'geo',
    data: data as ScatterSeriesOption['data'],
    // 纯装饰：image 符号热区会越入市界，silent 后事件穿透给 geo 区域
    silent: true,
    symbolSize: Math.round((narrow ? 22 : 60) * scale),
    label: {
      show: true,
      position: 'bottom',
      distance: narrow ? 3 : 5,
      formatter: (p: { data?: unknown }) => cityShort((p.data as { city?: string } | null)?.city ?? ''),
      color: '#ffffff',
      fontSize: Math.max(9, Number(((narrow ? 9.5 : 12.5) * scale).toFixed(1))),
      fontWeight: 700,
      textShadowColor: 'rgba(21,58,52,0.65)',
      textShadowBlur: 4,
    },
    z: 4,
  }
}

/** 卫星档夜光城市：琥珀色脉冲光点挂全部地市质心（半径随条目数），市名白字压深色描影 */
export function buildNightSeries(
  centroids: CentroidMap,
  counts: Record<string, number>,
  narrow: boolean,
): EffectScatterSeriesOption {
  const values = Object.values(counts)
  const maxCount = Math.max(1, ...values)
  const data = Object.entries(centroids).map(([city, center]) => ({
    name: city,
    // [lng, lat, count]：symbolSize/label 回调按 val[2] 取条目数
    value: [center[0], center[1], counts[city] ?? 0],
  }))

  return {
    name: '夜光城市',
    type: 'effectScatter',
    coordinateSystem: 'geo',
    data: data as EffectScatterSeriesOption['data'],
    // 纯装饰：光点热区会压住 geo 区域点击，silent 后事件穿透
    silent: true,
    symbolSize: (val) => {
      const ratio = (val[2] as number) / maxCount
      return (narrow ? 7 : 10) + Math.sqrt(Math.max(0, ratio)) * 22
    },
    rippleEffect: { brushType: 'stroke', scale: 2.6, period: 3.6 },
    itemStyle: {
      color: 'rgba(255, 205, 122, 0.95)',
      shadowBlur: 16,
      shadowColor: 'rgba(255, 178, 80, 0.85)',
    },
    label: {
      show: true,
      position: 'bottom',
      distance: narrow ? 4 : 6,
      formatter: (p: { name?: string }) => (p.name ?? '').replace(/市$/, ''),
      color: '#f4fbff',
      fontSize: narrow ? 9.5 : 12.5,
      fontWeight: 700,
      textShadowColor: 'rgba(4, 26, 44, 0.88)',
      textShadowBlur: 5,
    },
    z: 5,
  }
}
