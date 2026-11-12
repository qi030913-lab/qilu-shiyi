// AI 助手页演示数据（M1 纯前端 mock，阶段 6 切后端 OpenAI 兼容服务）
import type { SuggestedQuestion } from '@/types'

export const suggestedQuestions: SuggestedQuestion[] = [
  {
    group: '推荐提问',
    questions: [
      '泰山为什么被称为“五岳独尊”？',
      '济南的泉水文化有哪些特点？',
      '鲁菜的起源和代表菜有哪些？',
      '曲阜三孔的历史意义是什么？',
      '推荐一条适合学生的齐鲁文化研学路线',
      '山东有哪些非物质文化遗产？',
    ],
  },
  {
    group: '田野探访',
    questions: ['帮我找找关于山东剪纸的图片', '潍坊杨家埠村怎么去？有哪些作坊可参观？'],
  },
  {
    group: '文化知识',
    questions: ['分析一下《论语》对齐鲁文化的影响', '齐国与鲁国的文化气质有什么不同？'],
  },
  {
    group: '学习创作',
    questions: ['帮我生成一份祭孔大典的研学提纲', '怎么给家乡的老手艺写一份口述史？'],
  },
]

export const aiCapabilities = [
  { key: 'search', title: '智能语义搜索', desc: '用自然语言，找到想要的文化内容', icon: 'search' },
  { key: 'chat', title: 'AI问答', desc: '随时提问，深入了解齐鲁文化', icon: 'chat' },
  { key: 'guide', title: '对话式田野向导', desc: '规划行程、实地探访的智能伙伴', icon: 'compass' },
  { key: 'push', title: '智能推送与互动激励', desc: '个性推荐，激发学习与参与', icon: 'bell' },
  { key: 'vision', title: '跨模态以图搜图', desc: '上传图片，发现相似的文化遗产（敬请期待）', icon: 'image' },
]
