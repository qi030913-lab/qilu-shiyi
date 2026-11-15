// 媒体上传：multipart/form-data 二进制请求，无法走 mock 处理器，
// 直接用 axios 实例（鉴权拦截器与响应解包仍统一生效）
import http from './http'
import type { UploadedMedia } from '@/types'

// 与后端 ALLOWED_UPLOAD_EXTS / MEDIA_UPLOAD_MAX_BYTES 同口径
export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024
export const MAX_SUBMISSION_IMAGES = 6

export function uploadImage(file: File): Promise<UploadedMedia> {
  const form = new FormData()
  form.append('file', file)
  // 不显式设置 Content-Type：axios 会自动补带 boundary 的 multipart 头
  return http.post('/media/uploads', form)
}
