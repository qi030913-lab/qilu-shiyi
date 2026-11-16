import type { UploadedMedia } from '@/types'
import { registerMockMedia } from './data/siteops'

// mock 通道的文件上传替身：FormData 无法经 mockRequest 的 JSON 管道传输，
// 由 api/media.ts 在 VITE_USE_MOCK=true 时直接调用本函数。
// 不产生真实网络请求，返回与后端 MediaUploadOut 同构的描述对象；
// 占位图用 data URL，避免 object URL 生命周期无人回收。
const PLACEHOLDER_PIXEL =
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"></svg>')

export async function mockUploadImage(file: File): Promise<UploadedMedia> {
  // 浏览器环境可真实解码位图尺寸；jsdom 等无位图环境回落 null，
  // 与后端 width/height 可为 null 的契约对齐
  let width: number | null = null
  let height: number | null = null
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file)
      width = bitmap.width
      height = bitmap.height
      bitmap.close()
    } catch {
      width = null
      height = null
    }
  }
  const media: UploadedMedia = {
    id: Date.now(),
    type: 'image',
    url: PLACEHOLDER_PIXEL,
    originalName: file.name,
    mime: file.type || 'application/octet-stream',
    sizeBytes: file.size,
    width,
    height,
    // 与后端 LOW_QUALITY_WIDTH=400 同口径
    isLowQuality: width !== null && width < 400,
  }
  // 落媒体登记表：Banner 外键校验与 imageUrl 回显据此模拟后端 Media 表
  registerMockMedia(media.id, media.url)
  return media
}
