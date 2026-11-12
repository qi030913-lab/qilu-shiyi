// 平台统计演示数据：原型看板数字为合成演示口径（阶段 4 由 is_synthetic 工厂落库）
import type { NewsItem, PlatformStat } from '@/types'

export const platformStats: PlatformStat[] = [
  { key: 'entries', label: '文化条目', value: '1,280', sub: '' },
  { key: 'cities', label: '已点亮地市', value: '16', sub: '' },
  { key: 'students', label: '学生参与', value: '3,568', sub: '' },
  { key: 'courses', label: '共建课程', value: '42', sub: '' },
  { key: 'exhibitions', label: '教师策展', value: '136', sub: '' },
  { key: 'views', label: '累计浏览', value: '8,920', sub: '' },
]

export const latestNews: NewsItem[] = [
  { id: 1, title: '“齐鲁拾遗”平台正式上线', date: '2026-09-01', dot: 'primary' },
  { id: 2, title: '泰山民间传说专题征集活动开始', date: '2026-08-28', dot: 'cinnabar' },
  { id: 3, title: 'AI 方言助手内测版发布', date: '2026-08-20', dot: 'jade' },
  { id: 4, title: '2026 年优秀学生作品展启幕', date: '2026-08-15', dot: 'primary' },
  { id: 5, title: '与山东省博物馆达成合作意向', date: '2026-08-10', dot: 'ochre' },
]

// 学生成果页顶部六指标
export const worksStats: PlatformStat[] = [
  { key: 'students', label: '学生参与', value: '3,568', sub: '来自128所高校与中学' },
  { key: 'works', label: '优秀作品', value: '1,280', sub: '图文·视频·音频·交互' },
  { key: 'views', label: '作品总浏览', value: '286.5万', sub: '被更多人看见' },
  { key: 'favorites', label: '总收藏', value: '12.6万', sub: '家乡的故事被珍藏' },
  { key: 'citations', label: '引用使用', value: '8,920', sub: '被课程、展览与研究引用' },
  { key: 'coop', label: '续写合作', value: '1,062', sub: '跨学校·跨地域·共创' },
]

// 学生成长曲线（1–6 月）
export const growthCurve = {
  months: ['1月', '2月', '3月', '4月', '5月', '6月'],
  students: [180, 320, 460, 590, 740, 892],
  works: [96, 148, 210, 268, 336, 426],
  views: [320, 520, 690, 880, 1080, 1280], // 单位 ×1000
}

// 课程来源分布环图
export const courseSource = [
  { name: '历史文化类', value: 328 },
  { name: '非遗传承类', value: 281 },
  { name: '乡村调研类', value: 215 },
  { name: '数字创意类', value: 184 },
  { name: '社会实践类', value: 153 },
  { name: '其他', value: 128 },
]

// 续写关系网（原型右下放射图）
export const relationNetwork = {
  center: { name: '齐鲁拾遗\n续写社区' },
  nodes: [
    { name: '济南·古城记忆', value: '12次合作' },
    { name: '威海·海洋文化', value: '8次合作' },
    { name: '青岛·城市变迁', value: '10次合作' },
    { name: '临沂·红色记忆', value: '7次合作' },
    { name: '菏泽·民俗艺术', value: '9次合作' },
    { name: '泰安·泰山文化', value: '15次合作' },
  ],
}
