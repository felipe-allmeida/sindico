import { fullDate, todayISO } from '../../../lib/dates'

export const dayOf = (instant: string) => fullDate(todayISO(new Date(instant)))

/** Things one under the other inside a card. */
export const column = { display: 'flex', flexDirection: 'column', gap: 1.5 }
