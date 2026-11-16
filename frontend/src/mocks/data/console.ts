// 管理控制台 mock 数据池：概览摘要 + C2 用户/审计可变内存池（刷新页面即重置）
import type { AuditLog, ConsoleSummary, ConsoleUser, UserRole } from '@/types'
import { mockEntries } from './entries'
import { mockWorks } from './works'
import { mockClaims, mockClasses, mockModerationComments, mockReviewTasks } from './workspace'

// mock 会话里 demo_admin 的固定 id（与 handlers.buildMockUser 保持同一来源）
export const MOCK_ADMIN_ID = 9001

const seedIso = (minutesAgo: number): string => new Date(Date.now() - minutesAgo * 60_000).toISOString()

// ---------- 用户池：对齐后端 seed_demo（1 管理员 + 2 教师 + 30 学生 = 33） ----------
const rosterStudents = mockClasses.flatMap((c) =>
  c.students.map((s) => ({ ...s, school: c.school })),
)

const extraStudentNames = [
  '谢知远', '韩若水', '范云飞', '方乐游', '罗清和',
  '苏映雪', '许观澜', '沈砚秋', '袁慕白', '程听澜',
  '陆怀瑾', '江晚晴', '傅明诚', '薛采薇', '尹星河',
]

const baseStudents: ConsoleUser[] = rosterStudents.map((s, i) => ({
  id: s.id,
  username: s.username,
  displayName: s.displayName,
  role: 'student',
  school: s.school,
  className: s.className,
  avatar: null,
  isActive: true,
  isSynthetic: true,
  createdAt: seedIso(60 * 24 * 20 - i),
}))

const extraStudents: ConsoleUser[] = extraStudentNames.map((name, i) => ({
  id: 8201 + i,
  username: `demo_student_${String(16 + i).padStart(2, '0')}`,
  displayName: name,
  role: 'student',
  school: i % 2 === 0 ? '济南市历下区实验小学' : '潍坊市潍城区实验小学',
  className: i % 2 === 0 ? '五年级（1）班' : '四年级（2）班',
  avatar: null,
  isActive: true,
  isSynthetic: true,
  createdAt: seedIso(60 * 24 * 10 - i),
}))

const staffUsers: ConsoleUser[] = [
  {
    id: 9002,
    username: 'demo_teacher_1',
    displayName: '王明远',
    role: 'teacher',
    school: '齐鲁文化职业学院',
    className: null,
    avatar: null,
    isActive: true,
    isSynthetic: true,
    createdAt: seedIso(60 * 24 * 30),
  },
  {
    id: 9003,
    username: 'demo_teacher_2',
    displayName: '沈知微',
    role: 'teacher',
    school: '齐鲁文化职业学院',
    className: null,
    avatar: null,
    isActive: true,
    isSynthetic: true,
    createdAt: seedIso(60 * 24 * 30 + 30),
  },
  {
    id: MOCK_ADMIN_ID,
    username: 'demo_admin',
    displayName: '平台管理员',
    role: 'admin',
    school: '齐鲁文化职业学院',
    className: null,
    avatar: null,
    isActive: true,
    isSynthetic: true,
    createdAt: seedIso(60 * 24 * 31),
  },
]

// 可变内存池：控制台建号/改号直接作用于此数组
export const mockConsoleUsers: ConsoleUser[] = [...baseStudents, ...extraStudents, ...staffUsers]

export const MOCK_USER_SCALE = {
  users: mockConsoleUsers.length,
  students: mockConsoleUsers.filter((u) => u.role === 'student').length,
  teachers: mockConsoleUsers.filter((u) => u.role === 'teacher').length,
  admins: mockConsoleUsers.filter((u) => u.role === 'admin').length,
}

// ---------- 审计池：种子留痕对齐 workspace 既有动作命名 ----------
const seedAudit = (
  id: number,
  actorId: number,
  actorName: string,
  action: string,
  targetType: string,
  targetId: string,
  detail: Record<string, unknown>,
  daysAgo: number,
): AuditLog => ({
  id,
  actorId,
  actorName,
  action,
  targetType,
  targetId,
  detail,
  ip: '127.0.0.1',
  createdAt: seedIso(60 * 24 * daysAgo),
})

export const mockAuditLogs: AuditLog[] = [
  seedAudit(7001, 9002, '王明远', 'review_approve', 'entry', '9101', { result: 'approved' }, 1),
  seedAudit(7002, 9002, '王明远', 'feature_entry', 'entry', '9105', { featured: true }, 2),
  seedAudit(7003, 9003, '沈知微', 'review_reject', 'entry', '9108', { result: 'rejected' }, 2),
  seedAudit(7004, 9002, '王明远', 'claim_approved', 'claim', '6202', { comment: '同意认领' }, 3),
  seedAudit(7005, 9003, '沈知微', 'comment_visible', 'comment', '6302', { note: '审核通过' }, 4),
  seedAudit(7006, 9002, '王明远', 'feature_work', 'work', '5101', { featured: true }, 5),
  seedAudit(7007, 9003, '沈知微', 'review_changes_requested', 'entry', '9112', { result: 'changes_requested' }, 6),
  seedAudit(7008, 9003, '沈知微', 'comment_hidden', 'comment', '6308', { note: '与条目无关' }, 7),
  seedAudit(7009, MOCK_ADMIN_ID, '平台管理员', 'user_create', 'user', '8215', { role: 'student' }, 8),
  seedAudit(7010, MOCK_ADMIN_ID, '平台管理员', 'user_update', 'user', '8210', {
    changes: { role: { from: 'student', to: 'teacher' } },
  }, 9),
]

let auditSeq = 7100

// 控制台写操作统一追加审计（actor 固定为当前 mock 会话管理员）；
// targetId 收 string 以承接分类/专题等字符串主键（后端 AuditLog.target_id 本就是字符串列）
export function appendConsoleAudit(
  action: string,
  targetType: string,
  targetId: number | string,
  detail: Record<string, unknown>,
): AuditLog {
  const log: AuditLog = {
    id: ++auditSeq,
    actorId: MOCK_ADMIN_ID,
    actorName: '平台管理员',
    action,
    targetType,
    targetId: String(targetId),
    detail,
    ip: '127.0.0.1',
    createdAt: new Date().toISOString(),
  }
  mockAuditLogs.unshift(log)
  return log
}

// 与后端 apps/console/api.py 的 console_summary 同口径：条目/作品从内存池实时计数
export function buildConsoleSummary(): ConsoleSummary {
  return {
    ...MOCK_USER_SCALE,
    entries: mockEntries.length,
    works: mockWorks.length,
    pendingReviews: mockReviewTasks.filter((t) => t.status === 'pending').length,
    pendingClaims: mockClaims.filter((c) => c.status === 'pending').length,
    pendingComments: mockModerationComments.filter((c) => c.status === 'pending').length,
    // 内存池审计流为演示值，保持稳定不随会话写入跳动
    auditLogs7d: 12,
  }
}

// 供 handlers 复用的角色白名单
export const MOCK_ROLES: UserRole[] = ['student', 'teacher', 'admin']
