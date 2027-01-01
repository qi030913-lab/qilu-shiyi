import { describe, expect, it } from 'vitest'
import { mockRequest } from '@/mocks'
import { mockUploadImage } from '@/mocks/upload'
import type { AuditLog, ConsoleMapLandmark, MapLandmark, PageResult } from '@/types'

describe('地图组件运营 mock 通道', () => {
  it('公开端点返回 12 条默认启用地标', async () => {
    const list = await mockRequest<MapLandmark[]>('/regions/landmarks')
    expect(list).toHaveLength(12)
    const jinan = list.find((l) => l.adcode === 370100)
    expect(jinan).toMatchObject({
      cityName: '济南市',
      name: '泉城大殿',
      presetKey: 'hall',
      imageUrl: null,
      showOnDesktop: true,
      showOnMobile: true,
      labelPosDesk: 'top',
      labelPosMobile: 'bottom',
    })
    const yantai = list.filter((l) => l.adcode === 370600)
    expect(yantai).toHaveLength(2)
  })

  it('新增校验：非法城市/空名/图标源/两端同时隐藏/同端占用冲突', async () => {
    const post = (body: Record<string, unknown>) =>
      mockRequest<ConsoleMapLandmark>('/console/map-landmarks', { method: 'POST', body })

    await expect(post({ adcode: 999999, name: '探针', presetKey: 'hall' })).rejects.toMatchObject({
      status: 422,
      code: 'landmark_city_invalid',
    })
    await expect(post({ adcode: 370400, name: '  ', presetKey: 'hall' })).rejects.toMatchObject({
      status: 422,
      code: 'landmark_name_required',
    })
    await expect(post({ adcode: 370400, name: '探针', presetKey: 'nope' })).rejects.toMatchObject({
      status: 422,
      code: 'landmark_preset_invalid',
    })
    await expect(post({ adcode: 370400, name: '探针', presetKey: '' })).rejects.toMatchObject({
      status: 422,
      code: 'landmark_image_required',
    })
    await expect(post({ adcode: 370400, name: '探针', imageId: 999999 })).rejects.toMatchObject({
      status: 422,
      code: 'media_not_found',
    })
    await expect(
      post({ adcode: 370400, name: '探针', presetKey: 'hall', showOnDesktop: false, showOnMobile: false }),
    ).rejects.toMatchObject({ status: 422, code: 'landmark_visibility_invalid' })
    // 济南市桌面端已被默认「泉城大殿」占用
    await expect(
      post({ adcode: 370100, name: '冲突探针', presetKey: 'hall', showOnDesktop: true, showOnMobile: false }),
    ).rejects.toMatchObject({ status: 422, code: 'landmark_slot_conflict' })
  })

  it('新增/修改/删除 ↔ 公开端点与审计同步', async () => {
    const media = await mockUploadImage(new File(['lm'], 'landmark.png', { type: 'image/png' }))

    const created = await mockRequest<ConsoleMapLandmark>('/console/map-landmarks', {
      method: 'POST',
      body: {
        adcode: 370400,
        name: '台儿庄古城',
        presetKey: 'pavilion',
        showOnDesktop: true,
        showOnMobile: false,
        labelPosDesk: 'top',
      },
    })
    expect(created.cityName).toBe('枣庄市')
    expect(created.imageUrl).toBeNull()

    let pub = await mockRequest<MapLandmark[]>('/regions/landmarks')
    expect(pub.some((l) => l.adcode === 370400 && l.name === '台儿庄古城')).toBe(true)

    // 更新为自定义图 + 改名
    const updated = await mockRequest<ConsoleMapLandmark>(
      `/console/map-landmarks/${created.id}`,
      {
        method: 'PATCH',
        body: { name: '台儿庄运河古城', presetKey: '', imageId: media.id, labelPosDesk: 'right' },
      },
    )
    expect(updated.name).toBe('台儿庄运河古城')
    expect(updated.imageUrl).toBe(media.url)
    expect(updated.presetKey).toBe('')

    pub = await mockRequest<MapLandmark[]>('/regions/landmarks')
    expect(pub.find((l) => l.adcode === 370400)?.imageUrl).toBe(media.url)

    const logs = await mockRequest<PageResult<AuditLog>>('/console/audit-logs?page=1&pageSize=20')
    const updateLog = logs.items.find((l) => l.action === 'landmark_update' && l.targetId === String(created.id))
    expect(updateLog).toBeTruthy()
    expect((updateLog?.detail as { changes: Record<string, unknown> }).changes.name).toEqual({
      from: '台儿庄古城',
      to: '台儿庄运河古城',
    })

    // 清空自定义图且不选内置图 → 422
    await expect(
      mockRequest(`/console/map-landmarks/${created.id}`, { method: 'PATCH', body: { imageId: null } }),
    ).rejects.toMatchObject({ status: 422, code: 'landmark_image_required' })

    // 停用 → 公开端点消失，控制台仍可见
    await mockRequest(`/console/map-landmarks/${created.id}`, { method: 'PATCH', body: { isActive: false } })
    pub = await mockRequest<MapLandmark[]>('/regions/landmarks')
    expect(pub.some((l) => l.adcode === 370400)).toBe(false)
    const rows = await mockRequest<ConsoleMapLandmark[]>('/console/map-landmarks?cityAdcode=370400')
    expect(rows.some((r) => r.id === created.id && r.isActive === false)).toBe(true)

    // 删除
    await mockRequest(`/console/map-landmarks/${created.id}`, { method: 'DELETE' })
    const after = await mockRequest<ConsoleMapLandmark[]>('/console/map-landmarks?cityAdcode=370400')
    expect(after.some((r) => r.id === created.id)).toBe(false)
    await expect(mockRequest(`/console/map-landmarks/${created.id}`, { method: 'DELETE' })).rejects.toMatchObject({
      status: 404,
      code: 'landmark_not_found',
    })
  })
})
