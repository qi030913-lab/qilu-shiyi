import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import type { RouteLocationNormalized } from 'vue-router'
import { teacherGuard } from '@/router'
import { useAuthStore } from '@/stores/auth'
import type { User } from '@/types'

function guardedRoute(path = '/workspace/dashboard') {
  return {
    fullPath: path,
    matched: [{ meta: { requiresTeacher: true } }],
  } as unknown as RouteLocationNormalized
}

const publicRoute = {
  fullPath: '/entries',
  matched: [{ meta: {} }],
} as unknown as RouteLocationNormalized

function makeUser(role: User['role']): User {
  return { id: 1, username: 't', displayName: '测试', role }
}

describe('teacherGuard 教师工作台路由守卫', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('公开路由直接放行，不查登录态', async () => {
    expect(await teacherGuard(publicRoute)).toBe(true)
  })

  it('匿名访问工作台 → 登录页并携带 redirect', async () => {
    const auth = useAuthStore()
    auth.token = ''
    const result = await teacherGuard(guardedRoute())
    expect(result).toEqual({ name: 'login', query: { redirect: '/workspace/dashboard' } })
  })

  it('刷新后 user 缺失：fetchMe 恢复为教师则放行', async () => {
    const auth = useAuthStore()
    auth.token = 'jwt-placeholder'
    expect(auth.user).toBeNull()
    vi.spyOn(auth, 'fetchMe').mockImplementation(async () => {
      auth.user = makeUser('teacher')
    })

    expect(await teacherGuard(guardedRoute())).toBe(true)
    expect(auth.fetchMe).toHaveBeenCalledOnce()
  })

  it('令牌失效（fetchMe 抛错）→ 登出并回登录页', async () => {
    const auth = useAuthStore()
    auth.token = 'expired'
    vi.spyOn(auth, 'fetchMe').mockRejectedValue(new Error('401'))
    const logoutSpy = vi.spyOn(auth, 'logout')

    const result = await teacherGuard(guardedRoute())
    expect(result).toMatchObject({ name: 'login' })
    expect(logoutSpy).toHaveBeenCalledOnce()
    expect(auth.token).toBe('')
  })

  it('学生角色不放行，回首页', async () => {
    const auth = useAuthStore()
    auth.token = 'jwt'
    auth.user = makeUser('student')
    expect(await teacherGuard(guardedRoute())).toEqual({ name: 'home' })
  })

  it('教师与管理员放行', async () => {
    const auth = useAuthStore()
    auth.token = 'jwt'
    auth.user = makeUser('teacher')
    expect(await teacherGuard(guardedRoute())).toBe(true)

    auth.user = makeUser('admin')
    expect(await teacherGuard(guardedRoute('/workspace/curation'))).toBe(true)
  })
})
