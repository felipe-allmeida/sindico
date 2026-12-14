/** A text in lower case and without accents, so a search finds a word however it was typed. */
const fold = (text: string): string => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

/** Whether the words searched appear in any of the texts, ignoring case and accents; an empty search matches everything. */
export function matches(query: string, ...texts: (string | undefined)[]): boolean {
  const wanted = fold(query.trim())
  return wanted === '' || fold(texts.filter(Boolean).join(' ')).includes(wanted)
}
