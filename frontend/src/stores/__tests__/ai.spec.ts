import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

// API 层整体打桩：本套只验证 store 的会话状态机，不触达 mock 引擎/网络
vi.mock('@/api/ai', () => ({
  sendAiMessage: vi.fn(),
  listAiConversations: vi.fn(),
  getAiConversation: vi.fn(),
  createAiConversation: vi.fn(),
  deleteAiConversation: vi.fn(),
  getSuggestedQuestions: vi.fn(),
  getAiCapabilities: vi.fn(),
}))

import {
  deleteAiConversation,
  getAiConversation,
  listAiConversations,
  sendAiMessage,
} from '@/api/ai'
import { useAiStore } from '@/stores/ai'
import type { AiMessage } from '@/types'

const assistantMessage = (id: number): AiMessage => ({
  id,
  role: 'assistant',
  content: '模拟回答',
  citations: [{ entryId: 1, title: '潍坊风筝', regionName: '潍坊市' }],
  createdAt: '2026-11-13T10:00:00.000Z',
})

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
})

describe('ai store 会话状态机', () => {
  it('初始为欢迎态且无活动会话', () => {
    const store = useAiStore()
    expect(store.messages).toHaveLength(1)
    expect(store.conversationId).toBeNull()
    expect(store.hasActiveConversation).toBe(false)
    expect(store.mode).toBe('mock')
  })

  it('首问落库 conversationId，续写时回传同 id', async () => {
    vi.mocked(sendAiMessage)
      .mockResolvedValueOnce({ message: assistantMessage(5001), conversationId: 7001, mode: 'mock' })
      .mockResolvedValueOnce({ message: assistantMessage(5002), conversationId: 7001, mode: 'mock' })

    const store = useAiStore()
    await store.ask('潍坊风筝有哪些讲究？')
    expect(sendAiMessage).toHaveBeenNthCalledWith(1, '潍坊风筝有哪些讲究？', null)
    expect(store.conversationId).toBe(7001)
    expect(store.messages).toHaveLength(3) // 欢迎语 + 用户消息 + 助手消息

    await store.ask('那杨家埠年画呢？')
    expect(sendAiMessage).toHaveBeenNthCalledWith(2, '那杨家埠年画呢？', 7001)
    expect(store.conversationId).toBe(7001)
    expect(store.messages).toHaveLength(5)
  })

  it('匿名结果 conversationId 为 null 时保持临时会话', async () => {
    vi.mocked(sendAiMessage).mockResolvedValueOnce({
      message: { ...assistantMessage(0) },
      conversationId: null,
      mode: 'mock',
    })
    const store = useAiStore()
    await store.ask('随便问问')
    expect(store.conversationId).toBeNull()
    expect(store.hasActiveConversation).toBe(false)
  })

  it('clear 断开当前会话并回到欢迎态', async () => {
    vi.mocked(sendAiMessage).mockResolvedValueOnce({
      message: assistantMessage(5003),
      conversationId: 7002,
      mode: 'mock',
    })
    const store = useAiStore()
    await store.ask('第一个问题')
    expect(store.conversationId).toBe(7002)

    store.clear()
    expect(store.conversationId).toBeNull()
    expect(store.messages).toHaveLength(1)
  })

  it('openConversation 用持久化消息替换线程', async () => {
    vi.mocked(getAiConversation).mockResolvedValueOnce({
      id: 7009,
      title: '历史话题',
      messageCount: 2,
      createdAt: '2026-11-12T08:00:00.000Z',
      updatedAt: '2026-11-12T09:00:00.000Z',
      messages: [
        { id: 1, role: 'user', content: '旧问题', createdAt: '2026-11-12T08:00:00.000Z' },
        { ...assistantMessage(2), createdAt: '2026-11-12T08:00:05.000Z' },
      ],
    })
    const store = useAiStore()
    await store.openConversation(7009)
    expect(store.conversationId).toBe(7009)
    expect(store.messages.map((m) => m.role)).toEqual(['user', 'assistant'])
  })

  it('removeConversation 调接口并从列表移除，删除当前会话时复位线程', async () => {
    vi.mocked(deleteAiConversation).mockResolvedValueOnce({ id: 7001, deleted: true })
    vi.mocked(listAiConversations).mockResolvedValueOnce([
      {
        id: 7001,
        title: '待删',
        messageCount: 2,
        createdAt: '2026-11-12T08:00:00.000Z',
        updatedAt: '2026-11-12T08:00:00.000Z',
      },
    ])
    const store = useAiStore()
    await store.refreshConversations()
    store.conversationId = 7001

    await store.removeConversation(7001)
    expect(deleteAiConversation).toHaveBeenCalledWith(7001)
    expect(store.conversations).toHaveLength(0)
    expect(store.conversationId).toBeNull()
    expect(store.messages).toHaveLength(1)
  })
})
