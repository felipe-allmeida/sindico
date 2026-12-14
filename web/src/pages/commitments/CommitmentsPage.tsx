import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { Permission } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { Page } from '../../components/design-system/page/Page'
import { Tabs } from '../../components/design-system/tabs/Tabs'
import { ContractCommitments } from '../../components/features/commitments/ContractCommitments'
import { Deadlines } from '../../components/features/obligations/Deadlines'

type CommitmentsTab = 'commitments' | 'deadlines'

/**
 * Everything that has to be up to date in the building: the commitments of the contract, month by month, and the
 * deadlines of the building. Each tab shows only to who reads it; the address says which one is open.
 */
export function CommitmentsPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const [params, setParams] = useSearchParams()
  const readsService = me.can(Permission.ServiceRead)
  const readsBuilding = me.can(Permission.BuildingRead)
  const visible: CommitmentsTab[] = [...(readsService ? ['commitments' as const] : []), ...(readsBuilding ? ['deadlines' as const] : [])]
  const asked = params.get('tab') === 'deadlines' ? 'deadlines' : 'commitments'
  const tab = visible.includes(asked) ? asked : visible[0]

  return (
    <Page>
      <PageHeader title={t('Commitments')} description={t('Everything that has to be up to date in the building. Everyone in the building sees this screen.')} />
      {tab === undefined ? <EmptyState>{t('Nothing to show here for your role.')}</EmptyState> : (
        <Tabs label={t('Commitments')} value={tab} onChange={(next) => setParams(next === 'deadlines' ? { tab: next } : {}, { replace: true })}
          items={[
            ...(readsService ? [{ value: 'commitments', label: t('Commitments of the contract'), content: tab === 'commitments' && <ContractCommitments /> }] : []),
            ...(readsBuilding ? [{ value: 'deadlines', label: t('Building deadlines'), content: tab === 'deadlines' && <Deadlines /> }] : []),
          ]} />
      )}
    </Page>
  )
}
