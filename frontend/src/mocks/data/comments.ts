import type { CommentItem } from '@/types'

// 评论与续写记录（M1 共享演示池，按条目 id 取模分配）
export const mockComments: CommentItem[] = [
  {
    id: 1,
    entryId: 1,
    author: '山海行者',
    role: '研学教师',
    date: '2026-10-26',
    content: '小时候跟着爷爷去逛庙会的记忆又回来了！泉水、糖葫芦、戏台子，都是满满的年味。',
    likes: 56,
  },
  {
    id: 2,
    entryId: 1,
    author: '林小棠',
    role: '文登区第二实验小学',
    date: '2026-10-27',
    content: '补充一条：杨家埠的年画作坊至今还保留着“刻版半天、拓印百张”的节奏，手速非常惊人。',
    likes: 32,
  },
  {
    id: 3,
    entryId: 3,
    author: '泉城老周',
    role: '市民投稿',
    date: '2026-10-21',
    content: '油旋要趁烫吃，中间那个窝儿蘸甜沫，是老济南早餐的标准答案。',
    likes: 41,
  },
  {
    id: 4,
    entryId: 9,
    author: '孔里人',
    role: '曲阜本地志愿者',
    date: '2026-10-06',
    content: '祭孔当天万仞宫墙开门的瞬间，钟鼓声一起，在场的学生都安静了，这就是仪式的力量。',
    likes: 78,
  },
]

export function commentsOf(entryId: number): CommentItem[] {
  return mockComments.filter((c) => c.entryId === entryId)
}
