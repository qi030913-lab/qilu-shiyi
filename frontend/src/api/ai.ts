import { request } from './client'
import type { AiMessage } from '@/types'

export const sendAiMessage = (content: string, conversationId?: number) =>
  request<{ message: AiMessage }>('POST', '/ai/conversations/messages', undefined, {
    content,
    conversationId,
  })
