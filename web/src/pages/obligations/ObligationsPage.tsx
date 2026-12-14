import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useObligations } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { Button } from '../../components/design-system/button/Button'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Loading } from '../../components/design-system/loading/Loading'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { Page } from '../../components/design-system/page/Page'
import { ObligationsLine } from '../../components/features/building/ObligationsLine'
import { NewObligation } from '../../components/features/obligations/NewObligation'
import { OpenObligationsCard } from '../../components/features/obligations/OpenObligationsCard'
import { ClosedObligationsCard } from '../../components/features/obligations/ClosedObligationsCard'

export function ObligationsPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const writes = me.can(Permission.BuildingWrite)
  const [adding, setAdding] = useState(false)
  const obligations = useObligations()
  const open = obligations.data?.items.filter((o) => o.state !== 'Closed') ?? []
  const closed = obligations.data?.items.filter((o) => o.state === 'Closed') ?? []

  return (
    <Page>
      <PageHeader title={t('Obligations')} description={t('Permits, reports, insurance and maintenance of the building, with the date each one is due. Everyone in the building sees this screen.')}>
      {writes && !adding && <Button variant="contained" onClick={() => setAdding(true)}>{t('Add obligation')}</Button>}
      </PageHeader>

      {adding && <NewObligation onClose={() => setAdding(false)} />}

      {obligations.isPending && <Loading />}
      {obligations.isError && <ErrorNote>{errorMessage(obligations.error)}</ErrorNote>}
      {obligations.data && <ObligationsLine open={obligations.data.open} overdue={obligations.data.overdue} dueSoon={obligations.data.dueSoon} />}
      {open.length > 0 && (
        <OpenObligationsCard open={open} writes={writes} />
      )}
      {closed.length > 0 && (
        <ClosedObligationsCard closed={closed} />
      )}
    </Page>
  )
}
