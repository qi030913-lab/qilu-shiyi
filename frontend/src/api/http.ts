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

http.interceptors.response.use(
  (response) => response.data,
  (error: AxiosError<ApiError>) => {
    const normalized: ApiError = error.response?.data ?? {
      code: 'network_error',
      message: error.message || '网络异常，请稍后重试',
    }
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