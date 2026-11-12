import { request } from './client'
import type { User } from '@/types'

export interface AuthResult {
  token: string
  user: User
}

export const login = (username: string, password: string) =>
  request<AuthResult>('POST', '/auth/login', undefined, { username, password })

export const register = (payload: { username: string; password: string; role?: string }) =>
  request<AuthResult>('POST', '/auth/register', undefined, payload)

export const fetchMe = () => request<User>('GET', '/users/me')
