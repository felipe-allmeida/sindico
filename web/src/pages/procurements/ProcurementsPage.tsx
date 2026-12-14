import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useProcurements } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { Button } from '../../components/design-system/button/Button'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Loading } from '../../components/design-system/loading/Loading'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { Page } from '../../components/design-system/page/Page'
import { NewProcurement } from '../../components/features/procurements/NewProcurement'
import { ProcurementsCard } from '../../components/features/procurements/ProcurementsCard'

export function ProcurementsPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const [opening, setOpening] = useState(false)
  const procurements = useProcurements()

  return (
    <Page>
      <PageHeader title={t('Hirings')} description={t('Each hiring shows the three quotes gathered and why one was chosen. Everyone in the building sees this screen.')}>
      {me.can(Permission.FinanceWrite) && !opening && <Button variant="contained" onClick={() => setOpening(true)}>{t('New hiring')}</Button>}
      </PageHeader>

      {opening && <NewProcurement onClose={() => setOpening(false)} />}

      {procurements.isPending && <Loading />}
      {procurements.isError && <ErrorNote>{errorMessage(procurements.error)}</ErrorNote>}
      {procurements.data?.length === 0 && <EmptyState>{t('No hirings yet.')}</EmptyState>}
      {procurements.data && procurements.data.length > 0 && (
        <ProcurementsCard procurements={procurements.data} />
      )}
    </Page>
  )
}
