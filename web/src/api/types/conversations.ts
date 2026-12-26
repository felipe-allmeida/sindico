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

/** How something asked to the assistant ended: it answered, it found nothing registered, or a request was opened for the team. */
export type ChatOutcome = 'Answered' | 'NoAnswer' | 'RequestOpened'

export interface Conversation {
  userId: string
  /** When the last message was written, by the person or by the assistant. */
  lastAt: string
  asked: number
  /** The last message the person wrote; empty when it had no text, such as an audio. */
  lastText: string
  /** How the last ask that ended did; null while none ended. */
  lastOutcome: ChatOutcome | null
}

export interface ConversationList {
  items: Conversation[]
  /** How many conversations of the building have an ask the assistant could not answer, whatever the filters. */
  noAnswer: number
  /** The asks that ended in the current month and how many of them the assistant answered without the team. */
  month: { from: string; to: string; asks: number; answered: number }
}

export interface ChatMessage {
  id: string
  fromPerson: boolean
  text: string
  files: number
  at: string
  fileName?: string | null
  isImage?: boolean
  /** How the ask ended, on the message of the person that ended it; a step in the middle of an ask has none. */
  outcome?: ChatOutcome | null
  /** The request the message opened; a message kept before this was recorded has none. */
  requestId?: string | null
  /** The protocol number of that request, while it exists. */
  requestNumber?: number | null
}
