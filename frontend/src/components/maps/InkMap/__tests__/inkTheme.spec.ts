import { describe, expect, it } from 'vitest'
import { buildGeoOption, regionFillBase } from '@/components/maps/InkMap/inkTheme'

describe('inkTheme 统一区块底色', () => {
  it.each([false, true])('geo 区块使用统一底色，不下发按密度着色的 regions（pageStyle=%s）', (pageStyle) => {
    const geo = buildGeoOption('qilu_370000', pageStyle)
    const base = (geo.itemStyle as { areaColor?: string }).areaColor
    expect(base).toBe(regionFillBase(pageStyle))
    // 不再按条目密度逐区着色
    expect(geo.regions).toBeUndefined()
  })

  it('首页档与地图页档底色不同且各自固定', () => {
    expect(regionFillBase(false)).toBe('rgba(112, 160, 138, 0.86)')
    expect(regionFillBase(true)).toBe('rgba(201, 226, 201, 0.62)')
  })
})
