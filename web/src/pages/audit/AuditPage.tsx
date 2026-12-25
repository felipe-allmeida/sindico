import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Permission } from '../../api/types'
import { useAddress } from '../../app/routing/address'
import { useCurrentUser } from '../../app/session/me'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { Page } from '../../components/design-system/page/Page'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { Tabs } from '../../components/design-system/tabs/Tabs'
import { auditPeriods, openingPeriod } from '../../components/features/audit/auditFilters'
import { Changes } from '../../components/features/audit/Changes'
import { Reads } from '../../components/features/audit/Reads'

/**
 * What happened in the building, read only by the manager: what was added, changed and removed, which opens first,
 * and who opened personal data. The address says which tab, period, filters, search and page are open, so a reload or a
 * link sent to someone opens the same records.
 */
export function AuditPage(): ReactElement {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const address = useAddress()
  const tab = address.oneOf('tab', ['changes', 'reads'], 'changes')
  const page = address.page
  const filters = {
    period: address.oneOf('period', auditPeriods, openingPeriod), from: address.text('from'), to: address.text('to'),
    who: address.text('who'), q: address.text('q'),
  }
  // A tab and a page are places the back button returns to; the filters of one tab do not follow into the other.
  const openTab = (next: string) => address.change({ tab: next === 'reads' ? 'reads' : null }, { clear: true, push: true })
  const clear = () => address.change({ tab: tab === 'reads' ? 'reads' : null }, { clear: true })
  // Every filter looks at all the records, so a new one starts from the first page.
  const filter = (values: Record<string, string>) => address.change(values)
  const turn = (next: number) => address.change({ page: next }, { push: true })

  return (
    <Page>
      <PageHeader title={t('Audit')} description={t('Only the manager sees it. No record can be changed or deleted here.')} />
      {!me.can(Permission.AuditRead) ? <EmptyState>{t('Only the manager reads the audit of the building.')}</EmptyState> : (
        <Tabs label={t('Audit')} value={tab} onChange={openTab} items={[
          { value: 'changes', label: t('Changes'), content: tab === 'changes' && (
            <Changes page={page} filters={{ ...filters, screen: address.text('screen'), action: address.text('action') }} onFilter={filter} onClear={clear} onPage={turn} />
          ) },
          { value: 'reads', label: t('Reads of personal data'), content: tab === 'reads' && (
            <Reads page={page} filters={{ ...filters, what: address.text('what') }} onFilter={filter} onClear={clear} onPage={turn} />
          ) },
        ]} />
      )}
    </Page>
  )
}
