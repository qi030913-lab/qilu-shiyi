import { describe, expect, it } from 'vitest'
import { mockRequest } from '@/mocks'
import type { ConsoleSummary, User } from '@/types'

describe('管理控制台 mock 通道', () => {
  it('GET /console/summary 返回完整十项概览口径', async () => {
    const summary = await mockRequest<ConsoleSummary>('/console/summary')
    expect(Object.keys(summary).sort()).toEqual(
      [
        'admins',
        'auditLogs7d',
        'entries',
        'pendingClaims',
        'pendingComments',
        'pendingReviews',
        'students',
        'teachers',
        'users',
        'works',
      ].sort(),
    )
    // 演示规模口径：30 学生 + 2 教师 + 1 管理员
    expect(summary.users).toBe(33)
    expect(summary.students).toBe(30)
    expect(summary.teachers).toBe(2)
    expect(summary.admins).toBe(1)
    expect(summary.entries).toBeGreaterThan(0)
  })

  it('登录按用户名映射角色：demo_admin→admin、demo_teacher→teacher、其余→student', async () => {
    const admin = await mockRequest<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: { username: 'demo_admin', password: 'demo123456' },
    })
    expect(admin.user.role).toBe('admin')
    expect(admin.token).toBe('mock-token-demo_admin')

    const teacher = await mockRequest<{ user: User }>('/auth/login', {
      method: 'POST',
      body: { username: 'demo_teacher_2', password: 'demo123456' },
    })
    expect(teacher.user.role).toBe('teacher')

    const student = await mockRequest<{ user: User }>('/auth/login', {
      method: 'POST',
      body: { username: 'demo_student_01', password: 'demo123456' },
    })
    expect(student.user.role).toBe('student')
  })

  it('登录后 /users/me 反映最近一次会话身份（支撑 mock 模式刷新守卫）', async () => {
    await mockRequest('/auth/login', { method: 'POST', body: { username: 'demo_admin' } })
    const me = await mockRequest<User>('/users/me')
    expect(me.username).toBe('demo_admin')
    expect(me.role).toBe('admin')
  })
})
