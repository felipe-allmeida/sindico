import type { ChatMessage, ChatOutcome } from '../../../api/types'

/** How an ask ended and, when it became a request that can be opened, which one. */
export interface AskResult {
  outcome: ChatOutcome
  request: { id: string; number: number } | null
}

/**
 * Where the result of each ask is shown in a conversation, by the id of the message it goes under: the last thing the
 * assistant said in reply to the message that ended the ask, or that message itself when nothing was said back.
 * @remarks An ask that took several messages has one result, under the end of it; the steps in the middle have none.
 */
export function resultsByMessage(messages: readonly ChatMessage[]): Map<string, AskResult> {
  const results = new Map<string, AskResult>()
  messages.forEach((message, index) => {
    if (!message.fromPerson || !message.outcome) return
    let under = message
    for (let next = index + 1; next < messages.length && !messages[next]!.fromPerson; next++) under = messages[next]!
    results.set(under.id, {
      outcome: message.outcome,
      request: message.outcome === 'RequestOpened' && message.requestId && message.requestNumber != null ? { id: message.requestId, number: message.requestNumber } : null,
    })
  })
  return results
}
