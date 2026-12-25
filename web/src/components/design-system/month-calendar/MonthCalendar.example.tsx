import { useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { currentMonth, todayISO } from '../../../lib/dates'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'
import { MonthCalendar, noMarks, type DayMarks } from './MonthCalendar'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'calendar', order: 10, wide: true }

export function Example(): ReactElement {
  const { t } = useTranslation()
  const [month, setMonth] = useState(currentMonth())
  const today = todayISO()
  const [day, setDay] = useState(today)
  const sample = currentMonth()
  const marks: Record<string, DayMarks> = {
    [`${sample}-05`]: { ...noMarks, confirmed: 1 },
    [`${sample}-12`]: { ...noMarks, waiting: 2, conflicts: 1 },
    [`${sample}-19`]: { ...noMarks, waiting: 1 },
    [`${sample}-24`]: { ...noMarks, draw: t('Christmas Eve') },
  }
  return (
    <Piece names="MonthCalendar" use={t('A month with what each day holds. Each mark has a dot and words, so no state is told by colour alone.')}>
      <MonthCalendar month={month} onMonth={setMonth} marks={marks} selected={day} onSelect={setDay} today={today} />
    </Piece>
  )
}
