import { request } from './client'
import type {
  AiCapability,
  AiConversation,
  AiConversationDetail,
  AiMessage,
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

// 有用/无用反馈：仅登录用户的持久化消息（id>0）可落库
export const setAiMessageFeedback = (id: number, feedback: '' | 'up' | 'down') =>
  request<AiMessage>('PATCH', `/ai/messages/${id}/feedback`, undefined, { feedback })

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
