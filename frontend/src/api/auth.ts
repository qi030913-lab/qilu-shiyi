import { request } from './client'
import type { User } from '@/types'

export interface AuthResult {
  token: string
  user: User
}

export const login = (username: string, password: string) =>
  request<AuthResult>('POST', '/auth/login', undefined, { username, password })

export interface RegisterPayload {
  username: string
  password: string
  role?: string
  displayName?: string
  school?: string
  college?: string
  className?: string
}

export const register = (payload: RegisterPayload) =>
  request<AuthResult>('POST', '/auth/register', undefined, payload)

// 守卫/会话恢复自行提示失效，静默拦截器 toast 避免重复
export const fetchMe = () => request<User>('GET', '/users/me', undefined, undefined, { silentError: true })
