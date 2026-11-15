import { describe, expect, it } from 'vitest'
import { mockUploadImage } from '@/mocks/upload'

describe('mock 通道文件上传替身', () => {
  it('回传与后端 MediaUploadOut 同构的描述对象', async () => {
    const file = new File(['fake-bytes'], 'field-photo.jpg', { type: 'image/jpeg' })
    const media = await mockUploadImage(file)
    expect(media).toMatchObject({
      type: 'image',
      originalName: 'field-photo.jpg',
      mime: 'image/jpeg',
      sizeBytes: file.size,
    })
    expect(typeof media.id).toBe('number')
    expect(typeof media.isLowQuality).toBe('boolean')
    // 占位图走 data URL，不依赖网络也不泄漏 object URL
    expect(media.url).toMatch(/^data:image\/svg\+xml/)
  })

  it('无位图解码环境时尺寸回落 null 且不判低清', async () => {
    const file = new File(['x'], 'tiny.png', { type: 'image/png' })
    const media = await mockUploadImage(file)
    // jsdom 通常不提供 createImageBitmap：width/height 为 null，isLowQuality 恒 false
    if (media.width === null) {
      expect(media.height).toBeNull()
      expect(media.isLowQuality).toBe(false)
    }
  })
})
