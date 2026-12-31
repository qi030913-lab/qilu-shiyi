// 第④层（首页专用）：齐鲁点景插画——预抠白透明 PNG 居中于市质心，市名挂在图标下方
import type { ScatterSeriesOption } from 'echarts/charts'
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

interface LandmarkDef {
  city: string
  name: string
  img: string
  desk?: boolean
  size?: number
  sizeMobile?: number
  labelPos?: { desk?: string; mobile?: string }
}

const HOME_LANDMARKS: LandmarkDef[] = [
  { city: '济南市', name: '泉城大殿', img: hall, labelPos: { desk: 'top', mobile: 'bottom' } },
  { city: '烟台市', name: '滨海天际线', img: skyline, desk: true },
  { city: '青岛市', name: '海上红阁', img: redPavilion },
  { city: '泰安市', name: '泰山古寺', img: temple, desk: true, labelPos: { desk: 'right' } },
  { city: '济宁市', name: '先贤石像', img: statue },
  { city: '临沂市', name: '沂蒙院落', img: courtyard, size: 50, sizeMobile: 19 },
  { city: '日照市', name: '胶东石屋', img: village, size: 50, sizeMobile: 19 },
  { city: '滨州市', name: '河畔小亭', img: pavilion, desk: false, labelPos: { mobile: 'top' } },
  { city: '淄博市', name: '龙山黑陶', img: pottery, desk: false },
  { city: '烟台市', name: '烟台灯塔', img: lighthouse, desk: false, labelPos: { mobile: 'top' } },
  { city: '泰安市', name: '五岳独尊', img: monument, desk: false, labelPos: { mobile: 'left' } },
  { city: '菏泽市', name: '曹州牡丹', img: peony, desk: false },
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

/** 点景城市集合：geo 市名让位给图标下方标签，避免文字压在插画上 */
export function landmarkCities(centroids: CentroidMap, narrow: boolean): Set<string> {
  return new Set(
    HOME_LANDMARKS.filter((lm) => centroids[lm.city] && (narrow ? lm.desk !== true : lm.desk !== false))
      .map((lm) => lm.city),
  )
}

export function buildLandmarkSeries(centroids: CentroidMap, narrow: boolean): ScatterSeriesOption {
  const data = HOME_LANDMARKS.filter(
    (lm) => centroids[lm.city] && (narrow ? lm.desk !== true : lm.desk !== false),
  ).map((lm) => {
    const item: Record<string, unknown> = {
      name: lm.name,
      city: lm.city,
      value: centroids[lm.city].slice(),
      symbol: `image://${lm.img}`,
    }
    const pointSize = narrow ? lm.sizeMobile : lm.size
    if (pointSize) item.symbolSize = pointSize
    const labelPos = narrow ? lm.labelPos?.mobile : lm.labelPos?.desk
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
    symbolSize: narrow ? 22 : 60,
    label: {
      show: true,
      position: 'bottom',
      distance: narrow ? 3 : 5,
      formatter: (p: { data?: unknown }) => cityShort((p.data as { city?: string } | null)?.city ?? ''),
      color: '#ffffff',
      fontSize: narrow ? 9.5 : 12.5,
      fontWeight: 700,
      textShadowColor: 'rgba(21,58,52,0.65)',
      textShadowBlur: 4,
    },
    z: 4,
  }
}