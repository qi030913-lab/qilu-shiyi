import { request } from './client'
import type { AiCapability, AiMessage, SuggestedQuestion } from '@/types'

export const sendAiMessage = (content: string, conversationId?: number) =>
  request<{ message: AiMessage }>('POST', '/ai/conversations/messages', undefined, {
    content,
    conversationId,
  })

export const getSuggestedQuestions = () =>
  request<SuggestedQuestion[]>('GET', '/ai/suggestions')

export const getAiCapabilities = () => request<AiCapability[]>('GET', '/ai/capabilities')
