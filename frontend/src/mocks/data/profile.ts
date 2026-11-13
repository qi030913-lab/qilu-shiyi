// 个人中心 mock 数据池：通知为可变内存状态，模拟后端已读闭环（刷新页面即重置，不落库）
import type { EntrySummary, MyComment, NotificationItem } from '@/types'
import { mockEntrySummaries } from './entries'
import { mockWorks } from './works'

// 收藏：取演示池前 4 条可见条目
export const mockFavoriteEntries: EntrySummary[] = mockEntrySummaries.slice(0, 4)

// 我的投稿：可见条目 + 两条合成的待审/驳回记录，覆盖审核进度展示
export const mockMySubmissions: EntrySummary[] = [
  {
    ...mockEntrySummaries[2],
    id: 9101,
    title: '济南油旋的百年市井香气',
    status: 'pending',
    authorName: '演示同学',
    school: '济南市历下区实验小学',
  },
  {
    ...mockEntrySummaries[5],
    id: 9102,
    title: '田野练习：一项待补全的庙会记录',
    status: 'rejected',
    authorName: '演示同学',
    school: '济南市历下区实验小学',
  },
  { ...mockEntrySummaries[0], authorName: '演示同学', school: '济南市历下区实验小学' },
  { ...mockEntrySummaries[3], authorName: '演示同学', school: '济南市历下区实验小学' },
]

// 我的作品：演示池前 3 件
export const mockMyWorks = mockWorks.slice(0, 3)

export const mockMyComments: MyComment[] = [
  {
    id: 8101,
    entryId: mockEntrySummaries[0].id,
    entryTitle: mockEntrySummaries[0].title,
    type: 'comment',
    content: '老家村口至今还有老手艺人在做，每年春节最热闹。',
    status: 'visible',
    createdAt: '2026-10-28T09:20:00',
  },
  {
    id: 8102,
    entryId: mockEntrySummaries[1].id,
    entryTitle: mockEntrySummaries[1].title,
    type: 'continuation',
    content: '补充一段口述：听爷爷讲过民国年间这条街的集市规矩。',
    status: 'pending',
    createdAt: '2026-11-02T14:05:00',
  },
]

// 通知池：可变，POST read / read-all 直接翻转 isRead
export const mockNotifications: NotificationItem[] = [
  {
    id: 7101,
    category: 'review',
    title: '投稿审核通过',
    content: `你的投稿《${mockEntrySummaries[0].title}》已通过教师审核并正式发布。`,
    link: `/entries/${mockEntrySummaries[0].id}`,
    isRead: false,
    createdAt: '2026-11-08T10:30:00',
  },
  {
    id: 7102,
    category: 'review',
    title: '投稿需要修改',
    content: '《田野练习：一项待补全的庙会记录》请补充访谈时间与口述人信息后重新提交。',
    link: '/account',
    isRead: false,
    createdAt: '2026-11-06T16:12:00',
  },
  {
    id: 7103,
    category: 'comment',
    title: '评论状态提醒',
    content: '你的一条评论已通过审核，现已公开展示。',
    link: `/entries/${mockEntrySummaries[0].id}`,
    isRead: true,
    createdAt: '2026-10-29T08:00:00',
  },
  {
    id: 7104,
    category: 'claim',
    title: '认领申请已受理',
    content: '你申请的续写认领已提交，等待教师审批。',
    link: '/claims',
    isRead: true,
    createdAt: '2026-10-25T11:40:00',
  },
]
