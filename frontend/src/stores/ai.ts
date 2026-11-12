import { ref } from 'vue'
import { defineStore } from 'pinia'
import { sendAiMessage } from '@/api/ai'
import type { AiMessage } from '@/types'

const WELCOME: AiMessage = {
  id: 0,
  role: 'assistant',
  content:
    '你好，我是“齐鲁拾遗”研学助手。可以问我山东各地的民俗、技艺与美食，例如：“潍坊有哪些非遗？”我会结合平台条目为你解答并附上出处。',
  createdAt: new Date().toISOString(),
}

// AI 助手会话状态：阶段 5 接 Ninja 关键词匹配模拟回复（无 LLM），接口形状与二期 SSE 切换保持兼容
export const useAiStore = defineStore('ai', () => {
  const messages = ref<AiMessage[]>([WELCOME])
  const sending = ref(false)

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
      const { message } = await sendAiMessage(trimmed)
      messages.value.push(message)
    } finally {
      sending.value = false
    }
  }

  function clear() {
    messages.value = [WELCOME]
  }

  return { messages, sending, ask, clear }
})
