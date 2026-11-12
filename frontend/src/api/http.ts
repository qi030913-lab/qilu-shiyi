import axios, { AxiosError } from 'axios'
import type { ApiError } from '@/types'

export const TOKEN_KEY = 'qilu_token'

const http = axios.create({
  baseURL: import.meta.env.VITE_API_BASE,
  timeout: 15000,
})

http.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

http.interceptors.response.use(
  (response) => response.data,
  (error: AxiosError<ApiError>) => {
    const normalized: ApiError = error.response?.data ?? {
      code: 'network_error',
      message: error.message || '网络异常，请稍后重试',
    }
    return Promise.reject(normalized)
  },
)

export default http
