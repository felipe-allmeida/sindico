import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { Visits } from '../../../api/types'

/** How the visit commitment of the contract stands, in words. */
export type VisitsLineProps = { visits: Pick<Visits, 'kept' | 'missed' | 'keptPercent' | 'required' | 'period' | 'monthVisits'> }

export function VisitsLine({ visits }: VisitsLineProps): ReactElement {
  const { t } = useTranslation()
  const { kept, missed, keptPercent: percent, required, period, monthVisits } = visits
  if (period === 'Month') {
    if (percent === null) return <p className="text-muted">{t('The visits have not started counting yet.')}</p>
    return (
      <p>
        <b className="font-semibold">{t('{{made}} of {{count}} visits made in the month.', { made: monthVisits, count: required })}</b>{' '}
        {missed > 0 && <b className="font-semibold text-danger">{t('The month ended without the promised visits.')}</b>}
      </p>
    )
  }
  if (percent === null) return <p className="text-muted">{t('No week has been judged yet.')}</p>
  return (
    <p>
      <b className="font-semibold">{required === 1
        ? t('{{kept}} of {{count}} weeks with a visit ({{percent}}%).', { kept, count: kept + missed, percent })
        : t('{{kept}} of {{count}} weeks with the promised visits ({{percent}}%).', { kept, count: kept + missed, percent })}</b>{' '}
      {missed > 0 && <b className="font-semibold text-danger">{required === 1
        ? t('{{count}} weeks without a visit.', { count: missed })
        : t('{{count}} weeks without the promised visits.', { count: missed })}</b>}
    </p>
  )
}
