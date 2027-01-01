// 教师工作台 mock 数据池：审核/认领/评论/看板/班级/关注，可变内存状态（刷新页面即重置）
import type {
  ChartSlice,
  ClaimModeration,
  ClassInfo,
  DashboardSummary,
  DifficultTopic,
  LearningProfile,
  ModerationComment,
  ReviewLog,
  ReviewTask,
  ReviewTaskDetail,
  StudentBrief,
  UsagePoint,
  WatchLevel,
  WatchlistItem,
  WordTerm,
} from '@/types'
import { mockEntries } from './entries'
import { mockWorks } from './works'

const iso = (offsetDays: number, hour = 9): string => {
  const d = new Date(Date.now() - offsetDays * 86_400_000)
  d.setHours(hour, 15, 0, 0)
  return d.toISOString()
}

// ---------- 审核任务（含日志，列表出口剥掉 logs） ----------
export interface MockReviewTask extends ReviewTask {
  logs: ReviewLog[]
}

export const mockReviewTasks: MockReviewTask[] = [
  {
    id: 6101,
    targetType: 'entry',
    targetId: 9101,
    targetTitle: '济南油旋的百年市井香气',
    targetSummary: '记录油旋作坊的清晨工序与三代传承人口述，附实地照片 6 张。',
    targetStatus: 'pending',
    submittedByName: '演示同学',
    reason: '学生投稿，等待教师审核发布',
    status: 'pending',
    createdAt: iso(1, 8),
    handledAt: null,
    logs: [],
  },
  {
    id: 6102,
    targetType: 'entry',
    targetId: 9103,
    targetTitle: '田野练习：庙会社火巡游观察笔记',
    targetSummary: '春节庙会社火队伍的角色、道具与路线记录，含一段采访录音。',
    targetStatus: 'pending',
    submittedByName: '林小溪',
    reason: '学生投稿，等待教师审核发布',
    status: 'pending',
    createdAt: iso(2, 14),
    handledAt: null,
    logs: [],
  },
  {
    id: 6103,
    targetType: 'work',
    targetId: mockWorks[0].id,
    targetTitle: mockWorks[0].title,
    targetSummary: '研学小组制作的非遗图文作品，申请进入学生成果展。',
    targetStatus: 'pending',
    submittedByName: '陈子安',
    reason: '作品参展审核',
    status: 'pending',
    createdAt: iso(3, 10),
    handledAt: null,
    logs: [],
  },
  {
    id: 6104,
    targetType: 'entry',
    targetId: 9102,
    targetTitle: '田野练习：一项待补全的庙会记录',
    targetSummary: '素材缺少时间地点信息，引用来源不完整。',
    targetStatus: 'pending',
    submittedByName: '周晓彤',
    reason: '素材缺口需补充',
    status: 'changes_requested',
    createdAt: iso(6, 11),
    handledAt: iso(4, 16),
    logs: [
      { id: 9101, action: 'changes_requested', comment: '请补充采访时间、地点与受访人信息。', reviewerName: '陈知远老师', createdAt: iso(4, 16) },
    ],
  },
  {
    id: 6105,
    targetType: 'entry',
    targetId: mockEntries[2].id,
    targetTitle: mockEntries[2].title,
    targetSummary: '资料翔实的民俗条目，教师复核通过并发布。',
    targetStatus: 'published',
    submittedByName: '王梓涵',
    reason: '学生投稿',
    status: 'approved',
    createdAt: iso(9, 9),
    handledAt: iso(8, 15),
    logs: [
      { id: 9102, action: 'approve', comment: '资料完整，文字流畅，同意发布。', reviewerName: '陈知远老师', createdAt: iso(8, 15) },
    ],
  },
  {
    id: 6106,
    targetType: 'work',
    targetId: mockWorks[2].id,
    targetTitle: mockWorks[2].title,
    targetSummary: '音频作品噪声较大，听感不达标。',
    targetStatus: 'rejected',
    submittedByName: '赵明轩',
    reason: '作品参展审核',
    status: 'rejected',
    createdAt: iso(12, 13),
    handledAt: iso(10, 10),
    logs: [
      { id: 9103, action: 'reject', comment: '录音环境噪声过大，请重新采集后再提交。', reviewerName: '孟清和老师', createdAt: iso(10, 10) },
    ],
  },
  {
    id: 6107,
    targetType: 'entry',
    targetId: 9104,
    targetTitle: '胶东花饽饽的面花谱系',
    targetSummary: '婚嫁、节庆、寿礼三类面花造型对比，配图 9 张。',
    targetStatus: 'pending',
    submittedByName: '孙佳怡',
    reason: '学生投稿，等待教师审核发布',
    status: 'pending',
    createdAt: iso(1, 16),
    handledAt: null,
    logs: [],
  },
]

let reviewLogSeq = 9200

function appendReviewLog(task: MockReviewTask, action: string, comment: string): void {
  task.logs.push({
    id: ++reviewLogSeq,
    action,
    comment,
    reviewerName: '陈知远老师',
    createdAt: new Date().toISOString(),
  })
}

export function toReviewTaskDetail(task: MockReviewTask): ReviewTaskDetail {
  return { ...task, logs: [...task.logs] }
}

// ---------- 认领审批 ----------
export const mockClaims: ClaimModeration[] = [
  { id: 6201, entryId: mockEntries[0].id, entryTitle: mockEntries[0].title, claimantName: '演示同学', reason: '家乡非遗课题，希望认领后补充家族传承线索。', status: 'pending', createdAt: iso(2, 15), handledAt: null },
  { id: 6202, entryId: mockEntries[1].id, entryTitle: mockEntries[1].title, claimantName: '林小溪', reason: '寒假研学小组计划走访杨家埠作坊。', status: 'pending', createdAt: iso(3, 11), handledAt: null },
  { id: 6203, entryId: mockEntries[3].id, entryTitle: mockEntries[3].title, claimantName: '陈子安', reason: '口述史写作练习。', status: 'approved', createdAt: iso(8, 10), handledAt: iso(7, 9) },
  { id: 6204, entryId: mockEntries[4].id, entryTitle: mockEntries[4].title, claimantName: '赵明轩', reason: '资料方向与条目不符。', status: 'rejected', createdAt: iso(11, 16), handledAt: iso(10, 14) },
]

// ---------- 评论审核 ----------
export const mockModerationComments: ModerationComment[] = [
  { id: 6301, entryId: mockEntries[0].id, entryTitle: mockEntries[0].title, authorName: '王梓涵', type: 'comment', content: '我奶奶家至今还留着一枚沙燕风筝模子，改天可以补拍给平台。', status: 'pending', createdAt: iso(1, 19) },
  { id: 6302, entryId: mockEntries[1].id, entryTitle: mockEntries[1].title, authorName: '孙佳怡', type: 'continuation', content: '续写：杨家埠年画的套色顺序通常是先印墨线，再由浅到深套五色。', status: 'pending', createdAt: iso(2, 17) },
  { id: 6303, entryId: mockEntries[2].id, entryTitle: mockEntries[2].title, authorName: '周晓彤', type: 'comment', content: '上周研学正好路过，现场比图片更震撼。', status: 'pending', createdAt: iso(3, 12) },
  { id: 6304, entryId: mockEntries[0].id, entryTitle: mockEntries[0].title, authorName: '匿名用户', type: 'comment', content: '广告链接，已折叠。', status: 'hidden', createdAt: iso(5, 21) },
  { id: 6305, entryId: mockEntries[3].id, entryTitle: mockEntries[3].title, authorName: '林小溪', type: 'comment', content: '条目里提到的路线很实用，按图索骥找到了作坊。', status: 'visible', createdAt: iso(7, 10) },
]

// ---------- 班级与学生 ----------
export interface MockClass extends ClassInfo {
  students: StudentBrief[]
}

const roster = (classId: number, classLabel: string, names: string[]): StudentBrief[] =>
  names.map((name, i) => ({
    id: 3000 + classId * 100 + i,
    username: `demo_student_${classId}${String(i + 1).padStart(2, '0')}`,
    displayName: name,
    className: classLabel,
    eventCount: 40 + ((classId * 7 + i * 13) % 180),
    workCount: (i * 2 + classId) % 6,
  }))

export const mockClasses: MockClass[] = [
  {
    id: 5101,
    name: '六年级（1）班',
    school: '济南市历下区实验小学',
    teacherName: '陈知远老师',
    studentCount: 0,
    students: roster(1, '六年级（1）班', ['演示同学', '林小溪', '陈子安', '王梓涵', '周晓彤', '赵明轩']),
  },
  {
    id: 5102,
    name: '六年级（2）班',
    school: '济南市历下区实验小学',
    teacherName: '孟清和老师',
    studentCount: 0,
    students: roster(2, '六年级（2）班', ['孙佳怡', '吴昊然', '郑一诺', '冯雨桐', '蒋博文']),
  },
  {
    id: 5103,
    name: '五年级（3）班',
    school: '潍坊市潍城区实验小学',
    teacherName: '李默教授',
    studentCount: 0,
    students: roster(3, '五年级（3）班', ['何静', '高源', '马若曦', '罗一鸣']),
  },
].map((c) => ({ ...c, studentCount: c.students.length }))

// ---------- 需关注名单 ----------
export const mockWatchlist: WatchlistItem[] = [
  { id: 6401, studentId: 3103, studentName: '周晓彤', className: '六年级（1）班', level: 'danger', reason: '连续两周无学习事件，作品提交为 0。', isResolved: false, createdAt: iso(5, 9) },
  { id: 6402, studentId: 3202, studentName: '吴昊然', className: '六年级（2）班', level: 'warning', reason: '提问频次骤降，课堂参与度下滑。', isResolved: false, createdAt: iso(8, 10) },
  { id: 6403, studentId: 3301, studentName: '何静', className: '五年级（3）班', level: 'info', reason: '新转入学生，需要适应期观察。', isResolved: true, createdAt: iso(15, 14) },
]

let watchSeq = 6500

// ---------- 教学看板 7 图 ----------
export function buildUsageCurve(days = 30): UsagePoint[] {
  const points: UsagePoint[] = []
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86_400_000)
    const seed = days - i
    points.push({
      date: d.toISOString().slice(0, 10),
      activeUsers: 180 + ((seed * 37) % 120),
      views: 900 + ((seed * 91) % 700),
      asks: 40 + ((seed * 13) % 60),
      searches: 120 + ((seed * 23) % 110),
    })
  }
  return points
}

export const mockWordCloud: WordTerm[] = [
  { name: '风筝', value: 48 }, { name: '年画', value: 41 }, { name: '非遗', value: 38 },
  { name: '泉水', value: 33 }, { name: '鲁菜', value: 29 }, { name: '封禅', value: 26 },
  { name: '剪纸', value: 24 }, { name: '杨家埠', value: 22 }, { name: '面花', value: 19 },
  { name: '研学路线', value: 17 }, { name: '论语', value: 15 }, { name: '陶瓷', value: 13 },
]

export const mockDifficultTopics: DifficultTopic[] = [
  { topic: '齐国与鲁国的文化气质差异', heat: 92 },
  { topic: '封禅制度的历史演变', heat: 81 },
  { topic: '木版年画套色工艺', heat: 74 },
  { topic: '黄河三角洲民俗迁徙', heat: 66 },
  { topic: '鲁菜刀工与火候', heat: 58 },
]

export const mockSubmitTypes: ChartSlice[] = [
  { name: '图文', value: 128 },
  { name: '视频', value: 64 },
  { name: '音频', value: 37 },
  { name: '交互', value: 22 },
  { name: 'AI 创作', value: 18 },
]

export const mockQualityDistribution: ChartSlice[] = [
  { name: '优秀', value: 46 },
  { name: '良好', value: 78 },
  { name: '合格', value: 52 },
  { name: '待提升', value: 19 },
]

const profileStore = new Map<number, LearningProfile>()
export function getMockLearningProfile(studentId: number): LearningProfile {
  if (!profileStore.has(studentId)) {
    const seed = studentId % 7
    const view = 42 + seed * 3
    const ask = 18 + seed * 2
    const submit = 12 + seed
    const interact = 100 - view - ask - submit
    profileStore.set(studentId, {
      studentId,
      studentName: mockClasses.flatMap((c) => c.students).find((s) => s.id === studentId)?.displayName ?? '学生',
      source: 'snapshot',
      viewRatio: view,
      askRatio: ask,
      submitRatio: submit,
      interactRatio: interact,
      totalEvents: 120 + seed * 17,
    })
  }
  return profileStore.get(studentId)!
}

// ---------- 摘要：从各池实时计数，动作后看板自动反映 ----------
export function buildWorkspaceSummary(): DashboardSummary {
  const visibleStatus = ['published', 'featured']
  return {
    pendingReviews: mockReviewTasks.filter((t) => t.status === 'pending').length,
    pendingClaims: mockClaims.filter((c) => c.status === 'pending').length,
    pendingComments: mockModerationComments.filter((c) => c.status === 'pending').length,
    students: mockClasses.reduce((sum, c) => sum + c.students.length, 0),
    classes: mockClasses.length,
    visibleEntries: mockEntries.filter((e) => visibleStatus.includes(e.status)).length,
    // mock 作品池无独立 status 字段，池中作品均为前台可见口径
    visibleWorks: mockWorks.length,
  }
}

// ---------- 状态翻转动作（与后端审核状态机同口径） ----------
export function flipReviewTask(
  task: MockReviewTask,
  status: ReviewTask['status'],
  action: string,
  comment: string,
): MockReviewTask {
  task.status = status
  task.handledAt = new Date().toISOString()
  // 与后端流程同口径：条目审核通过进 approved（待教师收录为条目），作品直接 published
  if (status === 'approved') task.targetStatus = task.targetType === 'entry' ? 'approved' : 'published'
  if (status === 'rejected') task.targetStatus = 'rejected'
  appendReviewLog(task, action, comment)
  return task
}

export function addMockWatchlist(studentId: number, level: WatchLevel, reason: string): WatchlistItem {
  const student = mockClasses.flatMap((c) => c.students).find((s) => s.id === studentId)
  const item: WatchlistItem = {
    id: ++watchSeq,
    studentId,
    studentName: student?.displayName ?? `学生 ${studentId}`,
    className: student?.className ?? '',
    level,
    reason,
    isResolved: false,
    createdAt: new Date().toISOString(),
  }
  mockWatchlist.unshift(item)
  return item
}
