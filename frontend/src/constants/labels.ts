// 展示层静态文案字典：与后端 taxonomy/works 枚举同口径，不依赖 mock 数据通道
import type { Work } from '@/types'

// 分类副标（原型分类卡下方小字），键对齐后端 categories.key
export const categorySubtitles: Record<string, string> = {
  festival: '庙会·年俗·人生礼仪',
  food: '小吃·食俗·老字号',
  street: '老街·古村·地名溯源',
  dialect: '方言·童谣·号子',
  legend: '民间信仰·神话·传说',
  memory: '红色印记·村变迁·老埠故事',
  innovation: 'AI影像·故事新编·创意策划',
}

// 作品类型中文标签，键对齐后端 WorkType 枚举
export const workTypeLabels: Record<Work['workType'], string> = {
  image_text: '图文作品',
  video: '视频作品',
  audio: '音频作品',
  interactive: '交互作品',
  ai: 'AI 创作',
}
