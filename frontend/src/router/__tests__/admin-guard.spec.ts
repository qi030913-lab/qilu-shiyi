import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import type { RouteLocationNormalized } from 'vue-router'
import { adminGuard } from '@/router'
import { useAuthStore } from '@/stores/auth'
import type { User } from '@/types'

function guardedRoute(path = '/console/summary') {
  return {
    fullPath: path,
    matched: [{ meta: { requiresAdmin: true } }],
  } as unknown as RouteLocationNormalized
}

const publicRoute = {
  fullPath: '/entries',
  matched: [{ meta: {} }],
} as unknown as RouteLocationNormalized

function makeUser(role: User['role']): User {
  return { id: 1, username: 'u', displayName: '测试', role }
}

describe('adminGuard 管理控制台路由守卫', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('公开路由直接放行，不查登录态', async () => {
    expect(await adminGuard(publicRoute)).toBe(true)
  })

  it('匿名访问控制台 → 登录页并携带 redirect', async () => {
    const auth = useAuthStore()
    auth.token = ''
    const result = await adminGuard(guardedRoute())
    expect(result).toEqual({ name: 'login', query: { redirect: '/console/summary' } })
  })

  it('刷新后 user 缺失：fetchMe 恢复为管理员则放行', async () => {
    const auth = useAuthStore()
    auth.token = 'jwt-placeholder'
    expect(auth.user).toBeNull()
    vi.spyOn(auth, 'fetchMe').mockImplementation(async () => {
      auth.user = makeUser('admin')
    })

    expect(await adminGuard(guardedRoute())).toBe(true)
    expect(auth.fetchMe).toHaveBeenCalledOnce()
  })

  it('令牌失效（fetchMe 抛错）→ 登出并回登录页', async () => {
    const auth = useAuthStore()
    auth.token = 'expired'
    vi.spyOn(auth, 'fetchMe').mockRejectedValue(new Error('401'))
    const logoutSpy = vi.spyOn(auth, 'logout')

    const result = await adminGuard(guardedRoute())
    expect(result).toMatchObject({ name: 'login' })
    expect(logoutSpy).toHaveBeenCalledOnce()
    expect(auth.token).toBe('')
  })

  it('学生角色不放行，落地 403 页', async () => {
    const auth = useAuthStore()
    auth.token = 'jwt'
    auth.user = makeUser('student')
    expect(await adminGuard(guardedRoute())).toEqual({ name: 'forbidden' })
  })

  it('教师角色不放行，落地 403 页（与教师工作台的 teacher+admin 同权刻意不同）', async () => {
    const auth = useAuthStore()
    auth.token = 'jwt'
    auth.user = makeUser('teacher')
    expect(await adminGuard(guardedRoute())).toEqual({ name: 'forbidden' })
  })

  it('管理员放行', async () => {
    const auth = useAuthStore()
    auth.token = 'jwt'
    auth.user = makeUser('admin')
    expect(await adminGuard(guardedRoute('/console/summary'))).toBe(true)
  })
})
