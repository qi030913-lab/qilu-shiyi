// AI 助手 mock：静态演示资料 + 可变会话池（模拟后端会话持久化，刷新页面即重置）
import type {
  AiCitation,
  AiConversationDetail,
  AiMessage,
  AiMessageResult,
  SuggestedQuestion,
} from '@/types'
import { mockEntries } from './entries'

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

// ---------- 可变会话池：与后端 AiConversation/AiMessage/AiCitation 三表同构 ----------
// mock 通道没有登录态概念，提问一律落池；真实后端匿名提问返回 conversationId=null
export const mockAiConversations: AiConversationDetail[] = []

const CONV_TITLE_MAX = 24
let convSeq = 8200
let msgSeq = 8300

function nowIso(): string {
  return new Date().toISOString()
}

function pickCitations(question: string): AiCitation[] {
  const hits = mockEntries
    .filter(
      (e) =>
        e.title.includes(question) ||
        e.tags.some((t) => question.includes(t)) ||
        [...question].some((ch) => ch.length === 1 && e.title.includes(ch) && /[一-龥]/.test(ch)),
    )
    .slice(0, 3)
  const picked = hits.length
    ? hits
    : [...mockEntries].sort((a, b) => b.viewCount - a.viewCount).slice(0, 2)
  return picked.map((e) => ({ entryId: e.id, title: e.title, regionName: e.regionName }))
}

function buildAnswer(question: string, citations: AiCitation[]): string {
  return (
    `关于“${question || '齐鲁乡土文化'}”，平台资料显示：\n` +
    citations.map((c, i) => `${i + 1}. 《${c.title}》——平台条目库收录的相关资料`).join('\n') +
    '\n\n（当前为 M1 模拟回复，正式版将接入 AI 服务并标注条目出处。）'
  )
}

export function createMockConversation(title = ''): AiConversationDetail {
  const now = nowIso()
  const conv: AiConversationDetail = {
    id: ++convSeq,
    title: title || `新会话 ${new Date().toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}`,
    messageCount: 0,
    createdAt: now,
    updatedAt: now,
    messages: [],
  }
  mockAiConversations.unshift(conv)
  return conv
}

export function removeMockConversation(id: number): boolean {
  const idx = mockAiConversations.findIndex((c) => c.id === id)
  if (idx === -1) return false
  mockAiConversations.splice(idx, 1)
  return true
}

/** 列表出口：剥掉 messages，形状对齐后端 AiConversationOut。 */
export function toConversationOut(conv: AiConversationDetail) {
  const { messages: _messages, ...rest } = conv
  return rest
}

/** 模拟一轮问答：首问自动建会话，续写挂到 conversationId 对应会话。 */
export function mockAsk(question: string, conversationId?: number | null): AiMessageResult {
  const text = question.trim()
  let conv = conversationId ? mockAiConversations.find((c) => c.id === conversationId) : undefined
  if (!conv) {
    conv = createMockConversation(text.slice(0, CONV_TITLE_MAX))
  }

  const citations = pickCitations(text)
  const userMsg: AiMessage = { id: ++msgSeq, role: 'user', content: text, createdAt: nowIso() }
  const assistantMsg: AiMessage = {
    id: ++msgSeq,
    role: 'assistant',
    content: buildAnswer(text, citations),
    citations,
    createdAt: nowIso(),
  }
  conv.messages.push(userMsg, assistantMsg)
  conv.messageCount += 2
  conv.updatedAt = assistantMsg.createdAt
  // 最近活跃的会话浮到列表顶部
  mockAiConversations.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))

  return { message: assistantMsg, conversationId: conv.id, mode: 'mock' }
}
