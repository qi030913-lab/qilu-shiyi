import { describe, expect, it, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useMapStore } from '@/stores/map'

describe('map 下钻状态机', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('初始为省级山东', () => {
    const map = useMapStore()
    expect(map.level).toBe('province')
    expect(map.currentAdcode).toBe(370000)
    expect(map.breadcrumb).toHaveLength(1)
    expect(map.currentName).toBe('山东省')
  })

  it('省 → 市下钻追加面包屑', () => {
    const map = useMapStore()
    map.drillTo(370700, '潍坊市')
    expect(map.level).toBe('city')
    expect(map.currentAdcode).toBe(370700)
    expect(map.breadcrumb.map((c) => c.name)).toEqual(['山东省', '潍坊市'])
  })

  it('市 → 区下钻到第三级', () => {
    const map = useMapStore()
    map.drillTo(370700, '潍坊市')
    map.drillTo(370703, '寒亭区')
    expect(map.level).toBe('district')
    expect(map.breadcrumb).toHaveLength(3)
  })

  it('逐级回退与跨级回退', () => {
    const map = useMapStore()
    map.drillTo(370700, '潍坊市')
    map.drillTo(370703, '寒亭区')
    map.drillUp()
    expect(map.level).toBe('city')
    expect(map.currentAdcode).toBe(370700)
    map.drillTo(370703, '寒亭区')
    map.drillUp('province')
    expect(map.level).toBe('province')
    expect(map.currentAdcode).toBe(370000)
  })

  it('省级不能继续回退', () => {
    const map = useMapStore()
    map.drillUp()
    expect(map.level).toBe('province')
    expect(map.breadcrumb).toHaveLength(1)
  })

  it('reset 回到初始态并清选中', () => {
    const map = useMapStore()
    map.drillTo(370700, '潍坊市')
    map.reset()
    expect(map.level).toBe('province')
    expect(map.selectedEntry).toBeNull()
  })
})
