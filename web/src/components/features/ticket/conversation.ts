import type { MessageOrigin, TicketAttachment, TicketEvent, TicketEventKind, TicketMessage } from '../../../api/types'
import { t } from '../../../i18n'
import { whenLabel } from '../../../lib/dates'
import { roleLabel } from '../../../lib/labels'

/** One thing said in the conversation of a request: a message, or a file sent in the middle of it. */
export type ConversationItem =
  | ({ kind: 'message' } & TicketMessage)
  | { kind: 'file'; id: string; origin: MessageOrigin; mine: boolean; at: string; fileName: string; isImage: boolean }

/**
 * The messages and the files of a request in one line of time, the oldest first. A file sits where it arrived, and
 * after a message of the same instant, which is the words sent with it.
 */
export function conversationItems(messages: TicketMessage[], attachments: TicketAttachment[]): ConversationItem[] {
  const items: ConversationItem[] = [
    ...messages.map((m) => ({ kind: 'message' as const, ...m })),
    ...attachments.map((a) => ({
      kind: 'file' as const, id: a.id, origin: a.origin ?? 'Person', mine: a.mine ?? false, at: a.at, fileName: a.fileName,
      isImage: a.contentType.startsWith('image/'),
    })),
  ]
  const time = (item: ConversationItem) => new Date(item.at).getTime()
  // The sort keeps the order given for equal instants, and the messages were put first.
  return items.sort((a, b) => time(a) - time(b))
}

/**
 * Who wrote an item, in words: the assistant; who answered for the team, with the role held then; or the person who
 * opened the request, who reads "You" in the own messages.
 */
export function authorLabel(item: Pick<TicketMessage, 'origin' | 'mine'> & Partial<Pick<TicketMessage, 'authorName' | 'authorRole'>>, openerName: string): string {
  if (item.origin === 'Assistant') return t('Assistant')
  if (item.origin === 'Team') {
    const name = item.authorName || t('Management team')
    return item.authorRole ? `${name} · ${roleLabel(item.authorRole)}` : name
  }
  return item.mine ? t('You') : item.authorName || openerName
}

const eventText: Record<TicketEventKind, () => string> = {
  Opened: () => t('It was opened'),
  OpenedUrgent: () => t('Opened as urgent'),
  TeamAlerted: () => t('Team alerted by e-mail'),
  FirstResponse: () => t('First answer'),
  MarkedUrgent: () => t('Marked as urgent'),
  UnmarkedUrgent: () => t('Urgency removed'),
  Resolved: () => t('It was closed'),
  Reopened: () => t('Reopened'),
}

/** What happened to a request, each event with its name, who did it and when, in the order received. */
export function timelineItems(events: TicketEvent[], now: Date = new Date()): { id: string; title: string; detail: string }[] {
  return events.map((event, index) => ({
    id: `${index}-${event.kind}`,
    title: (eventText[event.kind] ?? (() => event.kind))(),
    detail: [event.actorName, event.throughAssistant ? t('with the assistant') : '', whenLabel(event.at, now)].filter(Boolean).join(' · '),
  }))
}
