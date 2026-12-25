import { useState, type ReactElement } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useObligations } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission, type Obligation } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { DetailHeader } from '../../components/design-system/detail-header/DetailHeader'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Page } from '../../components/design-system/page/Page'
import { Skeleton } from '../../components/design-system/skeleton/Skeleton'
import { DatesFlow } from '../../components/features/obligations/DatesFlow'

/**
 * The deadlines still without a date, on a screen of their own, away from the list: the team dates them one at a time.
 * @remarks The deadlines to go through are the ones without a date when the screen opens: one saved on the way leaves
 * the list of the building, but not the count of this visit.
 */
export function DeadlineDatesPage(): ReactElement {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const navigate = useNavigate()
  const obligations = useObligations()
  const [queue, setQueue] = useState<Obligation[] | null>(null)
  if (queue === null && obligations.data) setQueue(obligations.data.items.filter((o) => o.state === 'Pending'))

  if (!me.can(Permission.BuildingWrite)) return <Navigate to="/commitments" replace />
  return (
    <Page>
      <DetailHeader back="/commitments" backLabel={t('Back to the deadlines')} title={t('Tell the dates')} />
      {obligations.isPending && <Skeleton rows={4} label={t('Loading the deadlines…')} />}
      {obligations.isError && queue === null && <ErrorNote>{errorMessage(obligations.error)}</ErrorNote>}
      {queue?.length === 0 && <EmptyState>{t('Every deadline has its date.')}</EmptyState>}
      {queue && queue.length > 0 && <DatesFlow obligations={queue} onEnd={() => navigate('/commitments')} />}
    </Page>
  )
}
