import { useTranslation } from 'react-i18next'
import { useObligations } from '../../api/queries'
import { Permission } from '../../api/types'
import { useAddress } from '../../app/routing/address'
import { useCurrentUser } from '../../app/session/me'
import { AddButton } from '../../components/design-system/add-button/AddButton'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { Page } from '../../components/design-system/page/Page'
import { Tabs, type TabCount } from '../../components/design-system/tabs/Tabs'
import { ContractCommitments } from '../../components/features/commitments/ContractCommitments'
import { useCommitmentRows } from '../../components/features/commitments/useCommitmentRows'
import { Deadlines } from '../../components/features/obligations/Deadlines'
import { currentMonth, monthOrCurrent } from '../../lib/dates'

type CommitmentsTab = 'deadlines' | 'contract'

/**
 * Everything that has to be up to date in the building: the deadlines of the building, which open first, and the
 * commitments of the contract, month by month. Each tab shows only to who reads it, with how many of its items ask
 * for something; the address says which one is open and, on the contract, the month.
 */
export function CommitmentsPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const address = useAddress()
  const readsService = me.can(Permission.ServiceRead)
  const readsBuilding = me.can(Permission.BuildingRead)
  const visible: CommitmentsTab[] = [...(readsBuilding ? ['deadlines' as const] : []), ...(readsService ? ['contract' as const] : [])]
  const asked = address.oneOf<CommitmentsTab>('tab', ['deadlines', 'contract'], 'deadlines')
  const tab = visible.includes(asked) ? asked : visible[0]
  const month = monthOrCurrent(address.text('month'))

  const obligations = useObligations(readsBuilding).data
  const { rows } = useCommitmentRows(currentMonth(), readsService)
  const late = rows.filter((row) => !row.loading && row.tone === 'bad').length
  const near = rows.filter((row) => !row.loading && row.tone === 'wait').length
  const count = (value: number, bad: boolean): TabCount => ({ value, tone: bad ? 'bad' : 'wait', label: t('{{count}} need attention', { count: value }) })
  const deadlinesCount = obligations && count(obligations.overdue + obligations.dueSoon + obligations.pending, obligations.overdue > 0)
  const contractCount = count(late + near, late > 0)

  return (
    <Page>
      <PageHeader title={t('Commitments')} description={t('Everything that has to be up to date in the building. Everyone in the building sees this screen.')}>
        {tab === 'deadlines' && me.can(Permission.BuildingWrite) && <AddButton label={t('Add deadline')} to="/commitments/deadlines/new" />}
      </PageHeader>
      {tab === undefined ? <EmptyState>{t('Nothing to show here for your role.')}</EmptyState> : (
        <Tabs label={t('Commitments')} value={tab} onChange={(next) => address.change({ tab: next === 'contract' ? next : null }, { clear: true })}
          items={[
            ...(readsBuilding ? [{ value: 'deadlines', label: t('Deadlines'), count: deadlinesCount, content: tab === 'deadlines' && <Deadlines /> }] : []),
            ...(readsService ? [{ value: 'contract', label: t('Contract'), count: contractCount, content: tab === 'contract' && <ContractCommitments month={month} onMonth={(next) => address.change({ month: next })} /> }] : []),
          ]} />
      )}
    </Page>
  )
}
