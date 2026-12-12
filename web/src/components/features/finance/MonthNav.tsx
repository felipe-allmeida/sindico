import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { currentMonth, monthName, shiftMonth } from '../../../lib/dates'
import { Button } from '../../base/Button'

export type MonthNavProps = {
  /** The month shown, as yyyy-mm. */
  month: string
  onChange: (month: string) => void
}

/** The month being looked at, with the way to the month before and to the next, never past the current one. */
export function MonthNav({ month, onChange }: MonthNavProps): ReactElement {
  const { t } = useTranslation()
  return (
    <nav aria-label={t('Month')} className="flex items-center gap-3">
      <Button variant="ghost" aria-label={t('Previous month')} onClick={() => onChange(shiftMonth(month, -1))}>‹</Button>
      <b className="min-w-0 flex-1 text-center font-display text-title first-letter:uppercase sm:min-w-[11rem] sm:flex-none">{monthName(month)}</b>
      <Button variant="ghost" aria-label={t('Next month')} disabled={month >= currentMonth()} onClick={() => onChange(shiftMonth(month, 1))}>›</Button>
    </nav>
  )
}
