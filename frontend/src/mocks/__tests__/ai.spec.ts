import { beforeEach, describe, expect, it } from 'vitest'
import { mockRequest } from '@/mocks'
import { MockHttpError } from '@/mocks/handlers'
import { mockAiConversations } from '@/mocks/data/ai'
import type { AiConversation, AiConversationDetail, AiMessageResult } from '@/types'

beforeEach(() => {
  mockAiConversations.splice(0, mockAiConversations.length)
})

describe('mock AI 会话池', () => {
  it('首问自动建会话并返回引用卡', async () => {
    const resp = await mockRequest<AiMessageResult>('/ai/conversations/messages', {
      method: 'POST',
      body: { content: '潍坊风筝有哪些讲究？' },
    })
    expect(resp.mode).toBe('mock')
    expect(resp.conversationId).not.toBeNull()
    expect(resp.message.id).toBeGreaterThan(0)
    expect(resp.message.citations?.length).toBeGreaterThan(0)

    const list = await mockRequest<AiConversation[]>('/ai/conversations')
    expect(list).toHaveLength(1)
    expect(list[0].title).toBe('潍坊风筝有哪些讲究？')
    expect(list[0].messageCount).toBe(2)
    expect('messages' in list[0]).toBe(false) // 列表出口剥掉消息体

    const detail = await mockRequest<AiConversationDetail>(`/ai/conversations/${resp.conversationId}`)
    expect(detail.messages.map((m) => m.role)).toEqual(['user', 'assistant'])
  })

  it('续写携带 conversationId 挂到同一会话', async () => {
    const first = await mockRequest<AiMessageResult>('/ai/conversations/messages', {
      method: 'POST',
      body: { content: '泰山封禅是怎么回事？' },
    })
    const second = await mockRequest<AiMessageResult>('/ai/conversations/messages', {
      method: 'POST',
      body: { content: '那历代帝王有哪些？', conversationId: first.conversationId },
    })
    expect(second.conversationId).toBe(first.conversationId)

    const detail = await mockRequest<AiConversationDetail>(`/ai/conversations/${first.conversationId}`)
    expect(detail.messageCount).toBe(4)
    expect(detail.messages).toHaveLength(4)
    expect(await mockRequest('/ai/conversations')).toHaveLength(1)
  })

  it('未知 conversationId 返回 404 结构化错误', async () => {
    await expect(
      mockRequest('/ai/conversations/messages', {
        method: 'POST',
        body: { content: '问题', conversationId: 999999 },
      }),
    ).rejects.toBeInstanceOf(MockHttpError)
  })

  it('空会话创建与详情 404', async () => {
    const created = await mockRequest<AiConversation>('/ai/conversations', {
      method: 'POST',
      body: { title: '研学专题' },
    })
    expect(created).toMatchObject({ title: '研学专题', messageCount: 0 })
    await expect(mockRequest('/ai/conversations/999999')).rejects.toMatchObject({
      status: 404,
      code: 'ai_conversation_not_found',
    })
  })

  it('删除会话成功后再删返回 404', async () => {
    const created = await mockRequest<AiConversation>('/ai/conversations', {
      method: 'POST',
      body: {},
    })
    const deleted = await mockRequest<{ id: number; deleted: boolean }>(
      `/ai/conversations/${created.id}`,
      { method: 'DELETE' },
    )
    expect(deleted).toEqual({ id: created.id, deleted: true })
    await expect(mockRequest(`/ai/conversations/${created.id}`)).rejects.toMatchObject({
      code: 'ai_conversation_not_found',
    })
  })

  it('有新问答的会话浮到列表顶部', async () => {
    const older = await mockRequest<AiMessageResult>('/ai/conversations/messages', {
      method: 'POST',
      body: { content: '第一个会话' },
    })
    await mockRequest('/ai/conversations/messages', { method: 'POST', body: { content: '第二个会话' } })
    // 给旧会话补一轮问答，updatedAt 更新后应排到最前
    await mockRequest('/ai/conversations/messages', {
      method: 'POST',
      body: { content: '旧会话续写', conversationId: older.conversationId },
    })
    const list = await mockRequest<AiConversation[]>('/ai/conversations')
    expect(list[0].id).toBe(older.conversationId)
  })
})
