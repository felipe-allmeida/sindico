import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Permission } from '../../api/types'
import { useAddress } from '../../app/routing/address'
import { useCurrentUser } from '../../app/session/me'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { Page } from '../../components/design-system/page/Page'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { Tabs } from '../../components/design-system/tabs/Tabs'
import { Changes } from '../../components/features/audit/Changes'
import { Reads } from '../../components/features/audit/Reads'

/**
 * What happened in the building, read only by the manager: what was created, changed and removed, which opens first,
 * and who opened personal data. The address says which tab, page, kind of thing, search and choices are open.
 */
export function AuditPage(): ReactElement {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const address = useAddress()
  const tab = address.oneOf('tab', ['changes', 'reads'], 'changes')
  const page = address.page
  // A tab and a page are places the back button returns to; the filters of one tab do not follow into the other.
  const openTab = (next: string) => address.change({ tab: next === 'reads' ? 'reads' : null }, { clear: true, push: true })
  // The search and the choices look only at the records of the page on the screen, so they keep it.
  const filter = (values: Record<string, string>) => address.change(values, { keepPage: true })

  return (
    <Page>
      <PageHeader title={t('Audit')} description={t('What was created, changed and removed in the building, and who opened personal data, newest first.')} />
      {!me.can(Permission.AuditRead) ? <EmptyState>{t('Only the manager reads the audit of the building.')}</EmptyState> : (
        <Tabs label={t('Audit')} value={tab} onChange={openTab} items={[
          { value: 'changes', label: t('Changes'), content: tab === 'changes' && (
            <Changes page={page} kind={address.text('kind')} query={address.text('q')}
              onMove={(next, kind) => address.change({ page: next, kind }, { push: true })} onSearch={(q) => filter({ q })} />
          ) },
          { value: 'reads', label: t('Reads of personal data'), content: tab === 'reads' && (
            <Reads page={page} filters={{ q: address.text('q'), who: address.text('who'), what: address.text('what') }}
              onMove={(next) => address.change({ page: next, who: null, what: null }, { push: true })} onFilter={filter} />
          ) },
        ]} />
      )}
    </Page>
  )
}
