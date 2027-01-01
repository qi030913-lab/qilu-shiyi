import axios, { AxiosError } from 'axios'
import type { ApiError } from '@/types'
import { useCommonStore } from '@/stores/common'

export const TOKEN_KEY = 'qilu_token'

declare module 'axios' {
  export interface AxiosRequestConfig {
    // 业务侧自行处理错误提示时置 true，避免拦截器重复弹 toast
    silentError?: boolean
  }
}

const http = axios.create({
  baseURL: import.meta.env.VITE_API_BASE,
  timeout: 15000,
})

http.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// 同一错误消息短窗口去重：拦截器与业务 catch 可能各弹一次，合并为一条
let lastToast = { message: '', time: 0 }

// 统一兜底文案：后端返回了 message 就透传后端信息；取不到（空响应体/HTML/纯文本等）
// 一律降级到同一句，保证 toast 永远不为空、下游拿到的永远是规范 ApiError 对象
const FALLBACK_ERROR_MESSAGE = '网络异常，请稍后重试'

function extractBackendMessage(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null
  const message = (data as { message?: unknown }).message
  return typeof message === 'string' && message.trim() ? message : null
}

function normalizeApiError(error: AxiosError<ApiError>): ApiError {
  const data = error.response?.data
  const code =
    data && typeof data === 'object' && typeof (data as ApiError).code === 'string'
      ? (data as ApiError).code
      : 'network_error'
  return {
    code,
    message: extractBackendMessage(data) ?? FALLBACK_ERROR_MESSAGE,
    detail: data && typeof data === 'object' ? (data as ApiError).detail : undefined,
  }
}

http.interceptors.response.use(
  (response) => response.data,
  (error: AxiosError<ApiError>) => {
    const normalized = normalizeApiError(error)
    if (!error.config?.silentError) {
      const now = Date.now()
      if (normalized.message !== lastToast.message || now - lastToast.time > 2500) {
        lastToast = { message: normalized.message, time: now }
        useCommonStore().showToast(normalized.message, 'error')
      }
    }
    return Promise.reject(normalized)
  },
)

export default http