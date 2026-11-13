import { request } from './client'
import type {
  AiCapability,
  AiConversation,
  AiConversationDetail,
  AiMessageResult,
  SuggestedQuestion,
} from '@/types'

// 问答：匿名可调用（conversationId 返回 null，消息不落库）；登录用户自动持久化会话
export const sendAiMessage = (content: string, conversationId?: number | null) =>
  request<AiMessageResult>('POST', '/ai/conversations/messages', undefined, {
    content,
    conversationId,
  })

export const getSuggestedQuestions = () =>
  request<SuggestedQuestion[]>('GET', '/ai/suggestions')

export const getAiCapabilities = () => request<AiCapability[]>('GET', '/ai/capabilities')

// ---------- 会话管理（需登录，匿名调用后端返回 401） ----------
export const listAiConversations = () =>
  request<AiConversation[]>('GET', '/ai/conversations')

export const getAiConversation = (id: number) =>
  request<AiConversationDetail>('GET', `/ai/conversations/${id}`)

export const createAiConversation = (title = '') =>
  request<AiConversation>('POST', '/ai/conversations', undefined, { title })

export const deleteAiConversation = (id: number) =>
  request<{ id: number; deleted: boolean }>('DELETE', `/ai/conversations/${id}`)
