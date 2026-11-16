import { describe, expect, it } from 'vitest'
import { mockRequest } from '@/mocks'
import type { AuditLog, ConsoleSummary, ConsoleUser, PageResult, User } from '@/types'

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

  // ---------- C2：用户管理 ----------
  it('GET /console/users 分页与角色/状态/关键词筛选，种子口径 33 人', async () => {
    const page = await mockRequest<PageResult<ConsoleUser>>('/console/users?page=1&pageSize=10')
    expect(page.total).toBe(33)
    expect(page.items).toHaveLength(10)
    expect(page.page).toBe(1)
    expect(page.items[0]).toHaveProperty('isActive')
    expect(page.items[0]).toHaveProperty('isSynthetic')

    const admins = await mockRequest<PageResult<ConsoleUser>>('/console/users?role=admin')
    expect(admins.total).toBe(1)
    expect(admins.items[0].username).toBe('demo_admin')

    const hit = await mockRequest<PageResult<ConsoleUser>>('/console/users?keyword=demo_admin')
    expect(hit.total).toBe(1)
    const miss = await mockRequest<PageResult<ConsoleUser>>('/console/users?keyword=不存在的用户xyz')
    expect(miss.total).toBe(0)

    const inactive = await mockRequest<PageResult<ConsoleUser>>('/console/users?status=inactive')
    expect(inactive.total).toBe(0)
  })

  it('POST /console/users 建号入池并追加 user_create 审计', async () => {
    const created = await mockRequest<ConsoleUser>('/console/users', {
      method: 'POST',
      body: {
        username: 'c2_mock_teacher',
        password: 'demo123456',
        displayName: 'Mock 新教师',
        role: 'teacher',
      },
    })
    expect(created.role).toBe('teacher')
    expect(created.isActive).toBe(true)
    expect(created.isSynthetic).toBe(false)

    const after = await mockRequest<PageResult<ConsoleUser>>('/console/users?pageSize=100')
    expect(after.total).toBe(34)
    expect(after.items.some((u) => u.username === 'c2_mock_teacher')).toBe(true)

    const logs = await mockRequest<PageResult<AuditLog>>('/console/audit-logs?action=user_create')
    expect(logs.items.some((l) => l.targetId === String(created.id))).toBe(true)
  })

  it('POST /console/users 错误码与后端同构：重名 409、弱密码/非法角色/空名 422', async () => {
    await expect(
      mockRequest('/console/users', {
        method: 'POST',
        body: { username: 'demo_admin', password: 'demo123456', role: 'admin' },
      }),
    ).rejects.toMatchObject({ status: 409, code: 'username_taken' })

    await expect(
      mockRequest('/console/users', {
        method: 'POST',
        body: { username: 'c2_mock_weak', password: '123', role: 'student' },
      }),
    ).rejects.toMatchObject({ status: 422, code: 'weak_password' })

    await expect(
      mockRequest('/console/users', {
        method: 'POST',
        body: { username: 'c2_mock_bad_role', password: 'demo123456', role: 'superhero' },
      }),
    ).rejects.toMatchObject({ status: 422, code: 'role_not_allowed' })

    await expect(
      mockRequest('/console/users', {
        method: 'POST',
        body: { username: '   ', password: 'demo123456', role: 'student' },
      }),
    ).rejects.toMatchObject({ status: 422, code: 'username_required' })
  })

  it('PATCH /console/users/:id 改角色留 changes 审计；自降权/自停用 409；404 与空体 422', async () => {
    const target = (await mockRequest<PageResult<ConsoleUser>>('/console/users?role=student')).items[0]
    const updated = await mockRequest<ConsoleUser>(`/console/users/${target.id}`, {
      method: 'PATCH',
      body: { role: 'teacher', displayName: 'Mock 改名教师' },
    })
    expect(updated.role).toBe('teacher')
    expect(updated.displayName).toBe('Mock 改名教师')

    const logs = await mockRequest<PageResult<AuditLog>>('/console/audit-logs?action=user_update')
    const mine = logs.items.find((l) => l.targetId === String(target.id))
    expect(mine).toBeDefined()
    expect((mine!.detail as { changes: { role: { from: string; to: string } } }).changes.role).toEqual({
      from: 'student',
      to: 'teacher',
    })

    // 9001 是 mock 会话管理员自身
    await expect(
      mockRequest('/console/users/9001', { method: 'PATCH', body: { role: 'student' } }),
    ).rejects.toMatchObject({ status: 409, code: 'self_demote_forbidden' })
    await expect(
      mockRequest('/console/users/9001', { method: 'PATCH', body: { isActive: false } }),
    ).rejects.toMatchObject({ status: 409, code: 'self_deactivate_forbidden' })

    await expect(
      mockRequest('/console/users/999999', { method: 'PATCH', body: { role: 'teacher' } }),
    ).rejects.toMatchObject({ status: 404, code: 'user_not_found' })
    await expect(
      mockRequest(`/console/users/${target.id}`, { method: 'PATCH', body: {} }),
    ).rejects.toMatchObject({ status: 422, code: 'empty_update' })
  })

  it('GET /console/audit-logs 分页与 actor/targetType/时间窗过滤', async () => {
    const first = await mockRequest<PageResult<AuditLog>>('/console/audit-logs')
    expect(first.total).toBeGreaterThanOrEqual(10)
    expect(first.items[0]).toHaveProperty('actorName')
    expect(first.items[0]).toHaveProperty('detail')

    const userLogs = await mockRequest<PageResult<AuditLog>>('/console/audit-logs?targetType=user')
    expect(userLogs.items.every((l) => l.targetType === 'user')).toBe(true)

    const mine = await mockRequest<PageResult<AuditLog>>('/console/audit-logs?actorId=9001')
    expect(mine.items.every((l) => l.actorId === 9001)).toBe(true)

    const ancient = await mockRequest<PageResult<AuditLog>>('/console/audit-logs?dateTo=2000-01-01T00:00:00')
    expect(ancient.total).toBe(0)
  })
})
