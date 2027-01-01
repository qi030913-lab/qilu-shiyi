// 统一请求出口：VITE_USE_MOCK=true 走本地 mock 处理器，false 走 Django Ninja
import http from './http'
import { TOKEN_KEY } from './http'
import { mockRequest, MockHttpError } from '@/mocks'
import type { ApiError } from '@/types'

const useMock = import.meta.env.VITE_USE_MOCK === 'true'

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

function buildQuery(params?: Record<string, unknown>): string {
  if (!params) return ''
  const search = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value))
  })
  const qs = search.toString()
  return qs ? `?${qs}` : ''
}

export async function request<T>(
  method: HttpMethod,
  url: string,
  params?: Record<string, unknown>,
  data?: unknown,
  opts?: { silentError?: boolean },
): Promise<T> {
  if (useMock) {
    try {
      // mock 模式同样透传登录令牌：写操作类 handler 据此做与后端一致的 401 校验
      const token = localStorage.getItem(TOKEN_KEY)
      const headers: Record<string, string> = {}
      if (token) headers.Authorization = `Bearer ${token}`
      return await mockRequest<T>(`${url}${buildQuery(params)}`, { method, body: data, headers })
    } catch (err) {
      if (err instanceof MockHttpError) {
        const apiError: ApiError = { code: err.code, message: err.message }
        return Promise.reject(apiError)
      }
      throw err
    }
  }
  // 响应拦截器已解包 response.data，此处泛型双参仅为对齐 axios 签名
  return http.request<T, T>({ method, url, params, data, silentError: opts?.silentError }) as Promise<T>
}
