import { describe, expect, it } from 'vitest'
import { mockRequest } from '@/mocks'
import { mockUploadImage } from '@/mocks/upload'
import type { ConsoleHomeBackground, PublicHomeBackground } from '@/types'

describe('首页背景运营 mock 通道', () => {
  it('默认青绿山海，控制台与公开端点同值', async () => {
    const pub = await mockRequest<PublicHomeBackground>('/home-background')
    const consoleRow = await mockRequest<ConsoleHomeBackground>('/console/home-background')
    expect(pub).toEqual({ presetKey: 'blue_sea', imageUrl: null })
    expect(consoleRow).toMatchObject({ presetKey: 'blue_sea', imageId: null, imageUrl: null })
  })

  it('校验分支：空更新/非法预设/custom 无图/非法媒体', async () => {
    const patch = (body: Record<string, unknown>) =>
      mockRequest<ConsoleHomeBackground>('/console/home-background', { method: 'PATCH', body })

    await expect(patch({})).rejects.toMatchObject({ status: 422, code: 'empty_update' })
    await expect(patch({ presetKey: 'unknown' })).rejects.toMatchObject({
      status: 422,
      code: 'home_background_preset_invalid',
    })
    await expect(patch({ presetKey: 'custom' })).rejects.toMatchObject({
      status: 422,
      code: 'home_background_image_required',
    })
    await expect(patch({ imageId: 999999 })).rejects.toMatchObject({
      status: 422,
      code: 'media_not_found',
    })
  })

  it('预设切换、自定义底图与公开端点同步，最后还原默认', async () => {
    const patch = (body: Record<string, unknown>) =>
      mockRequest<ConsoleHomeBackground>('/console/home-background', { method: 'PATCH', body })

    try {
      const switched = await patch({ presetKey: 'ink_river' })
      expect(switched.presetKey).toBe('ink_river')
      expect(await mockRequest<PublicHomeBackground>('/home-background')).toEqual({
        presetKey: 'ink_river',
        imageUrl: null,
      })

      const media = await mockUploadImage(new File(['bg'], 'bg.jpg', { type: 'image/jpeg' }))
      const custom = await patch({ imageId: media.id })
      expect(custom).toMatchObject({ presetKey: 'custom', imageId: media.id, imageUrl: media.url })
      expect(await mockRequest<PublicHomeBackground>('/home-background')).toEqual({
        presetKey: 'custom',
        imageUrl: media.url,
      })

      // 切回内置预设清空自定义图
      const back = await patch({ presetKey: 'plain_paper' })
      expect(back.imageId).toBeNull()
      expect(back.imageUrl).toBeNull()
      expect(await mockRequest<PublicHomeBackground>('/home-background')).toEqual({
        presetKey: 'plain_paper',
        imageUrl: null,
      })
    } finally {
      await patch({ presetKey: 'blue_sea' })
    }
  })
})
