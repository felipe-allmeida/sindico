/** How much of the text of a notice goes in the WhatsApp message, the same limit the API applies. */
export const announcedBodyLength = 700

/**
 * The text of a notice as it goes in the WhatsApp message: whole up to the limit, cut with an ellipsis after it.
 * @remarks Mirrors `ConversationEngine.Announced` in the API, so the preview shows what is sent.
 */
export function announcedBody(body: string): { text: string; cut: boolean } {
  const text = body.trim()
  if (text.length <= announcedBodyLength) return { text, cut: false }
  // A pair of code units that makes one letter is never split.
  const last = text.charCodeAt(announcedBodyLength - 1)
  const end = last >= 0xd800 && last <= 0xdbff ? announcedBodyLength - 1 : announcedBodyLength
  return { text: `${text.slice(0, end).trimEnd()}…`, cut: true }
}

/** What the message says is left on the panel: the rest of a cut text, the files after the first, both or nothing. */
export function leftOnPanel(cut: boolean, files: number): 'text' | 'files' | 'both' | null {
  const more = files > 1
  if (cut && more) return 'both'
  if (cut) return 'text'
  return more ? 'files' : null
}
