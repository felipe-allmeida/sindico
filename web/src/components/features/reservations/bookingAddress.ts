/** The month written in an address, `YYYY-MM`, or null when the text is not one. Bookings look ahead, so a future month is kept. */
export function monthFrom(text: string): string | null {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(text) ? text : null
}

/** The day written in an address, `YYYY-MM-DD`, or null when the text is not a day of the calendar. */
export function dayFrom(text: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text)
  if (!match) return null
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])]
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? text : null
}
