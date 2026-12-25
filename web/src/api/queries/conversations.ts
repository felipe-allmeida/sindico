// The conversations with the assistant.
import { useQuery } from '@tanstack/react-query'
import { api } from '../client'
import type { ChatMessage, ChatOutcome, ConversationList, ConversationSummary, DayRange } from '../types'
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

/**
 * The conversations with the assistant that a result and a search leave, filtered by the server.
 * @remarks Each read is recorded in the audit, so the list is not asked again every minute. While a new search is on its way the list of the one before stays.
 */
export function useConversations(outcome: ChatOutcome | '' = '', q = '') {
  const search = new URLSearchParams({ ...(outcome && { outcome }), ...(q && { q }) }).toString()
  return useQuery({
    queryKey: ['conversations', 'list', outcome, q],
    queryFn: () => api<ConversationList>(`/conversations${search ? `?${search}` : ''}`),
    placeholderData: (previous) => previous,
  })
}

export function useConversation(userId: string) {
  return useQuery({ queryKey: ['conversations', userId], queryFn: () => api<ChatMessage[]>(`/conversations/${userId}`), refetchInterval: everyMinute })
}
