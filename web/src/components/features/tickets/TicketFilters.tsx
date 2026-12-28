import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { TicketPage } from '../../../api/types'
import { Segmented } from '../../design-system/segmented/Segmented'
import type { StatusChoice } from './filters'

export type TicketFiltersProps = {
  /** The status shown: one of them, or every request. */
  status: StatusChoice
  setStatus: (status: StatusChoice) => void
  /** How many requests each status holds under the other filters; nothing while the list has not come. */
  counts?: TicketPage['counts']
}

/**
 * The statuses to filter the requests by, in one bar: open (waiting for the team), in progress (answered), closed and
 * all. The two that still ask for work say how many requests they hold; the closed ones only pile up, so they do not.
 */
export function TicketFilters({ status, setStatus, counts }: TicketFiltersProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Segmented label={t('Filter by status')} value={status || 'all'} onChange={setStatus} options={[
      { value: 'Open', label: t('Open requests'), count: counts?.open },
      { value: 'Answered', label: t('In progress'), count: counts?.answered },
      { value: 'Resolved', label: t('Closed requests') },
      { value: 'all', label: t('All') },
    ]} />
  )
}
