// The conversations with the assistant.
import { useQuery } from '@tanstack/react-query'
import { api } from '../client'
import type { ChatMessage, Conversation, ConversationSummary, DayRange } from '../types'
import { everyMinute, between } from './shared'

/** How the assistant was used between two dates, each ask counted once; without dates, in the last 30 days. */
export function useConversationSummary(range: DayRange | null = null, enabled = true) {
  return useQuery({
    enabled,
    queryKey: ['conversations', 'summary', range?.from ?? '', range?.to ?? ''],
    queryFn: () => api<ConversationSummary>(range ? `/conversations/summary?${between(range)}` : '/conversations/summary'),
    refetchInterval: everyMinute,
  })
}

export function useConversations() {
  return useQuery({ queryKey: ['conversations'], queryFn: () => api<Conversation[]>('/conversations'), refetchInterval: everyMinute })
}

export function useConversation(userId: string) {
  return useQuery({ queryKey: ['conversations', userId], queryFn: () => api<ChatMessage[]>(`/conversations/${userId}`), refetchInterval: everyMinute })
}
