// The conversations with the assistant.
import type { DayRange } from './shared'

/** What an ask the assistant answered alone was about; `Other` is what it answered before the topic was recorded. */
export type ChatTopic = 'BuildingQuestion' | 'Booking' | 'DocumentsAndNotices' | 'Other'

export interface ConversationSummary extends Partial<DayRange> {
  days: number
  people: number
  messages: number
  /** The asks the assistant answered without the team, each ask counted once by how it ended. */
  answered: number
  /** The asks that found nothing registered. */
  noAnswer: number
  /** The asks that ended in a request for the team. */
  requestsOpened: number
  unanswered: { id?: string; userId: string; text: string; at: string }[]
  /** The asks that ended in the period. */
  asks?: number
  /** What the answered asks were about, always the same topics in the same order. */
  answeredByTopic?: { topic: ChatTopic; count: number }[]
  /** The same counts for the period before; nothing when nobody wrote in it. */
  previous?: (DayRange & { people: number; messages: number; answered: number; noAnswer: number; requestsOpened: number; asks: number }) | null
}

export interface Conversation {
  userId: string
  lastAt: string
  asked: number
}

export interface ChatMessage {
  id: string
  fromPerson: boolean
  text: string
  files: number
  at: string
  fileName?: string | null
  isImage?: boolean
}
