import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { useObligations } from '../../api/queries'
import { Permission } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { Page } from '../../components/design-system/page/Page'
import { Tabs, type TabCount } from '../../components/design-system/tabs/Tabs'
import { ContractCommitments } from '../../components/features/commitments/ContractCommitments'
import { useCommitmentRows } from '../../components/features/commitments/useCommitmentRows'
import { Deadlines } from '../../components/features/obligations/Deadlines'
import { currentMonth } from '../../lib/dates'

type CommitmentsTab = 'deadlines' | 'contract'

/**
 * Everything that has to be up to date in the building: the deadlines of the building, which open first, and the
 * commitments of the contract, month by month. Each tab shows only to who reads it, with how many of its items ask
 * for something; the address says which one is open.
 */
export function CommitmentsPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const [params, setParams] = useSearchParams()
  const readsService = me.can(Permission.ServiceRead)
  const readsBuilding = me.can(Permission.BuildingRead)
  const visible: CommitmentsTab[] = [...(readsBuilding ? ['deadlines' as const] : []), ...(readsService ? ['contract' as const] : [])]
  const asked = params.get('tab') === 'contract' ? 'contract' : 'deadlines'
  const tab = visible.includes(asked) ? asked : visible[0]

  const obligations = useObligations(readsBuilding).data
  const { rows } = useCommitmentRows(currentMonth(), readsService)
  const late = rows.filter((row) => !row.loading && row.tone === 'bad').length
  const near = rows.filter((row) => !row.loading && row.tone === 'wait').length
  const count = (value: number, bad: boolean): TabCount => ({ value, tone: bad ? 'bad' : 'wait', label: t('{{count}} need attention', { count: value }) })
  const deadlinesCount = obligations && count(obligations.overdue + obligations.dueSoon + obligations.pending, obligations.overdue > 0)
  const contractCount = count(late + near, late > 0)

  return (
    <Page>
      <PageHeader title={t('Commitments')} description={t('Everything that has to be up to date in the building. Everyone in the building sees this screen.')} />
      {tab === undefined ? <EmptyState>{t('Nothing to show here for your role.')}</EmptyState> : (
        <Tabs label={t('Commitments')} value={tab} onChange={(next) => setParams(next === 'contract' ? { tab: next } : {}, { replace: true })}
          items={[
            ...(readsBuilding ? [{ value: 'deadlines', label: t('Deadlines'), count: deadlinesCount, content: tab === 'deadlines' && <Deadlines /> }] : []),
            ...(readsService ? [{ value: 'contract', label: t('Contract'), count: contractCount, content: tab === 'contract' && <ContractCommitments /> }] : []),
          ]} />
      )}
    </Page>
  )
}
