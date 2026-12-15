import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { TicketStatus } from '../../../api/types'
import { Segmented } from '../../design-system/segmented/Segmented'

export type TicketFiltersProps = {
  status: TicketStatus | ''
  setStatus: (status: TicketStatus | '') => void
  /** How many requests each status holds, and all of them under the empty status. */
  counts: Record<TicketStatus | '', number>
}

/**
 * The statuses to filter the requests by, in one bar: open (waiting for the team), in progress (answered), closed and
 * all. The two that still ask for work say how many requests they hold; the closed ones only pile up, so they do not.
 */
export function TicketFilters({ status, setStatus, counts }: TicketFiltersProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Segmented label={t('Filter by status')} value={status || 'all'} onChange={(value) => setStatus(value === 'all' ? '' : value)} options={[
      { value: 'Open', label: t('Open requests'), count: counts.Open },
      { value: 'Answered', label: t('In progress'), count: counts.Answered },
      { value: 'Resolved', label: t('Closed requests') },
      { value: 'all', label: t('All') },
    ]} />
  )
}
