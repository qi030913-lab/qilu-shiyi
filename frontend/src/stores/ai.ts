import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import {
  deleteAiConversation,
  getAiConversation,
  listAiConversations,
  sendAiMessage,
  setAiMessageFeedback,
} from '@/api/ai'
import type { AiConversation, AiMessage } from '@/types'

const WELCOME: AiMessage = {
  id: 0,
  role: 'assistant',
  content:
    '你好，我是“齐鲁拾遗”研学助手。可以问我山东各地的民俗、技艺与美食，例如：“潍坊有哪些非遗？”我会结合平台条目为你解答并附上出处。',
  createdAt: new Date().toISOString(),
}

// AI 助手会话状态：阶段 6 起对话落后端会话表，首问拿到 conversationId 后续写回传；
// 匿名提问时 conversationId 始终为 null（后端不落库，消息 id 为 0）
export const useAiStore = defineStore('ai', () => {
  const messages = ref<AiMessage[]>([WELCOME])
  const sending = ref(false)
  const conversationId = ref<number | null>(null)
  const mode = ref<string>('mock')
  const conversations = ref<AiConversation[]>([])

  const hasActiveConversation = computed(() => conversationId.value !== null)

  async function ask(content: string) {
    const trimmed = content.trim()
    if (!trimmed || sending.value) return
    messages.value.push({
      id: Date.now(),
      role: 'user',
      content: trimmed,
      createdAt: new Date().toISOString(),
    })
    sending.value = true
    try {
      const result = await sendAiMessage(trimmed, conversationId.value)
      // 登录用户首问后拿到会话 id；匿名结果为 null，保持临时会话形态
      conversationId.value = result.conversationId
      mode.value = result.mode
      messages.value.push(result.message)
    } finally {
      sending.value = false
    }
  }

  /** 重新回答：丢弃最后一个用户问题之后的应答，用同一问题再问一次 */
  async function regenerate() {
    if (sending.value) return
    let lastUserIdx = -1
    for (let i = messages.value.length - 1; i >= 0; i--) {
      if (messages.value[i].role === 'user') {
        lastUserIdx = i
        break
      }
    }
    if (lastUserIdx < 0) return
    const question = messages.value[lastUserIdx].content
    messages.value = messages.value.slice(0, lastUserIdx + 1)
    sending.value = true
    try {
      const result = await sendAiMessage(question, conversationId.value)
      conversationId.value = result.conversationId
      mode.value = result.mode
      messages.value.push(result.message)
    } finally {
      sending.value = false
    }
  }

  /** 有用/无用反馈：再点同一值取消；登录持久化消息落库，匿名仅本地态 */
  async function setFeedback(message: AiMessage, value: 'up' | 'down') {
    const next = message.feedback === value ? '' : value
    message.feedback = next
    if (message.id > 0) {
      try {
        await setAiMessageFeedback(message.id, next)
      } catch {
        message.feedback = next === '' ? value : ''
      }
    }
  }

  /** 清空对话 = 回到欢迎态并断开当前会话，下一次提问开启新会话 */
  function clear() {
    messages.value = [WELCOME]
    conversationId.value = null
  }

  async function refreshConversations() {
    conversations.value = await listAiConversations()
  }

  /** 打开历史会话：用后端持久化消息替换当前线程 */
  async function openConversation(id: number) {
    const detail = await getAiConversation(id)
    conversationId.value = detail.id
    messages.value = detail.messages.length ? detail.messages : [WELCOME]
  }

  async function removeConversation(id: number) {
    await deleteAiConversation(id)
    if (conversationId.value === id) clear()
    conversations.value = conversations.value.filter((c) => c.id !== id)
  }

  return {
    messages,
    sending,
    conversationId,
    mode,
    conversations,
    hasActiveConversation,
    ask,
    regenerate,
    setFeedback,
    clear,
    refreshConversations,
    openConversation,
    removeConversation,
  }
})
