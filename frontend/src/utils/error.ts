import type { ApiError } from '@/types'

// 从未知错误对象提取后端统一错误体的 message，缺省回退兜底文案
export function errorMessage(err: unknown, fallback = '操作失败，请稍后再试'): string {
  return (err as ApiError)?.message ?? fallback
}