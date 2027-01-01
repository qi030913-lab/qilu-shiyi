import type { UserRole } from '@/types'

// 角色对应的内部落地页：教师进教师工作台，管理员进管理控制台，学生进学生工作台
export function roleHome(role?: UserRole | string | null): string {
  if (role === 'teacher') return '/workspace/dashboard'
  if (role === 'admin') return '/console/summary'
  return '/studio'
}
