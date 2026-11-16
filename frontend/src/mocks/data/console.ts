// 管理控制台 mock 数据池：C1 仅概览摘要，后续 C2-C5 扩展用户/审计/装修内存池
import type { ConsoleSummary } from '@/types'
import { mockEntries } from './entries'
import { mockWorks } from './works'
import { mockClaims, mockModerationComments, mockReviewTasks } from './workspace'

// mock 通道无用户池，账号口径对齐后端 seed_demo 演示规模（30 学生 + 2 教师 + 1 管理员）
const MOCK_USER_SCALE = { users: 33, students: 30, teachers: 2, admins: 1 }

// 与后端 apps/console/api.py 的 console_summary 同口径：条目/作品从内存池实时计数
export function buildConsoleSummary(): ConsoleSummary {
  return {
    ...MOCK_USER_SCALE,
    entries: mockEntries.length,
    works: mockWorks.length,
    pendingReviews: mockReviewTasks.filter((t) => t.status === 'pending').length,
    pendingClaims: mockClaims.filter((c) => c.status === 'pending').length,
    pendingComments: mockModerationComments.filter((c) => c.status === 'pending').length,
    // 内存池无审计流，给稳定演示值
    auditLogs7d: 12,
  }
}
