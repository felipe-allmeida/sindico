import type { ReactElement } from 'react'
import { Navigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useObligations } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { DetailHeader } from '../../components/design-system/detail-header/DetailHeader'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Page } from '../../components/design-system/page/Page'
import { Skeleton } from '../../components/design-system/skeleton/Skeleton'
import { PendingObligations } from '../../components/features/obligations/PendingObligations'

/** The deadlines still without a date, on a screen of their own, away from the list: the team dates each one here. */
export function DeadlineDatesPage(): ReactElement {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const obligations = useObligations()
  const pending = (obligations.data?.items ?? []).filter((o) => o.state === 'Pending')

  if (!me.can(Permission.BuildingWrite)) return <Navigate to="/commitments" replace />
  return (
    <Page>
      <DetailHeader back="/commitments" backLabel={t('Back to the deadlines')} title={t('Tell the dates')} />
      {obligations.isPending && <Skeleton rows={4} label={t('Loading the deadlines…')} />}
      {obligations.isError && <ErrorNote>{errorMessage(obligations.error)}</ErrorNote>}
      {obligations.data && pending.length === 0 && <EmptyState>{t('Every deadline has its date.')}</EmptyState>}
      {pending.length > 0 && <PendingObligations obligations={pending} writes />}
    </Page>
  )
}
