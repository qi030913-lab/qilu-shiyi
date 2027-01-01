import { describe, expect, it } from 'vitest'
import {
  DEFAULT_MAP_LANDMARKS,
  LANDMARK_PRESETS,
  LANDMARK_PRESET_IMAGES,
  buildLandmarkSeries,
  landmarkCities,
  resolveLandmarks,
} from '@/components/maps/InkMap/layers/landmarks'
import type { MapLandmark } from '@/types'

const centroids = {
  济南市: [117.2, 36.63] as [number, number],
  烟台市: [121.4, 37.46] as [number, number],
}

function row(overrides: Partial<MapLandmark> = {}): MapLandmark {
  return {
    adcode: 370100,
    cityName: '济南市',
    name: '泉城大殿',
    presetKey: 'hall',
    imageUrl: null,
    showOnDesktop: true,
    showOnMobile: true,
    labelPosDesk: '',
    labelPosMobile: '',
    sortOrder: 0,
    ...overrides,
  }
}

describe('地图地标图层', () => {
  it('默认数据 12 条且内置图键白名单与前端图库同构', () => {
    expect(DEFAULT_MAP_LANDMARKS).toHaveLength(12)
    for (const item of DEFAULT_MAP_LANDMARKS) {
      expect(LANDMARK_PRESET_IMAGES[item.presetKey]).toBeTruthy()
    }
    expect(LANDMARK_PRESETS.map((p) => p.key).sort()).toEqual(Object.keys(LANDMARK_PRESET_IMAGES).sort())
  })

  it('resolveLandmarks：自定义图优先、内置图键回落、无可用图标剔除', () => {
    const resolved = resolveLandmarks([
      row({ name: '自定义图', presetKey: 'hall', imageUrl: '/media/custom.png' }),
      row({ adcode: 370200, cityName: '青岛市', name: '内置图', presetKey: 'red-pavilion' }),
      row({ adcode: 370300, cityName: '淄博市', name: '脏数据', presetKey: '', imageUrl: null }),
    ])
    expect(resolved).toHaveLength(2)
    expect(resolved[0]).toMatchObject({ name: '自定义图', img: '/media/custom.png', city: '济南市' })
    expect(resolved[1]).toMatchObject({ name: '内置图', img: LANDMARK_PRESET_IMAGES['red-pavilion'] })
  })

  it('桌面端与移动端按各自可见性筛选，标签位置随端切换', () => {
    const landmarks = resolveLandmarks([
      row({ labelPosDesk: 'top', labelPosMobile: 'bottom' }),
      row({ adcode: 370600, cityName: '烟台市', name: '滨海天际线', showOnDesktop: true, showOnMobile: false }),
      row({ adcode: 370600, cityName: '烟台市', name: '烟台灯塔', presetKey: 'lighthouse', showOnDesktop: false, showOnMobile: true, labelPosMobile: 'top' }),
    ])

    const desk = buildLandmarkSeries(landmarks, centroids, false)
    const deskData = desk.data as unknown as { name: string; city: string; label?: { position: string } }[]
    expect(deskData.map((d) => d.name)).toEqual(['泉城大殿', '滨海天际线'])
    expect(deskData[0].label).toEqual({ position: 'top' })

    const mobile = buildLandmarkSeries(landmarks, centroids, true)
    const mobileData = mobile.data as unknown as { name: string; label?: { position: string } }[]
    expect(mobileData.map((d) => d.name)).toEqual(['泉城大殿', '烟台灯塔'])
    expect(mobileData[0].label).toEqual({ position: 'bottom' })
    expect(mobileData[1].label).toEqual({ position: 'top' })

    // 钉住模式排除指定城市
    const pinned = buildLandmarkSeries(landmarks, centroids, false, '烟台市')
    expect((pinned.data as unknown as { city: string }[]).map((d) => d.city)).toEqual(['济南市'])
  })

  it('landmarkCities 仅包含当前端可见且有质心的城市', () => {
    const landmarks = resolveLandmarks([
      row(),
      row({ adcode: 370600, cityName: '烟台市', name: '滨海天际线', showOnDesktop: false, showOnMobile: true }),
      row({ adcode: 370700, cityName: '潍坊市', name: '无质心', presetKey: 'hall' }),
    ])
    expect([...landmarkCities(landmarks, centroids, false)]).toEqual(['济南市'])
    expect([...landmarkCities(landmarks, centroids, true)].sort()).toEqual(['济南市', '烟台市'])
  })
})
