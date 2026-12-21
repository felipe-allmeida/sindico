import type { ReactElement } from 'react'
import { useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Permission } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { Page } from '../../components/design-system/page/Page'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { Tabs } from '../../components/design-system/tabs/Tabs'
import { Changes } from '../../components/features/audit/Changes'
import { Reads } from '../../components/features/audit/Reads'

/** The page in the address, so a reload or a shared link opens the same one; anything else is the first. */
function pageOf(text: string | null): number {
  const page = Number(text)
  return Number.isInteger(page) && page > 1 ? page : 1
}

/**
 * What happened in the building, read only by the manager: what was created, changed and removed, which opens first,
 * and who opened personal data. The address says which tab, page and kind of thing are open.
 */
export function AuditPage(): ReactElement {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'reads' ? 'reads' : 'changes'
  const page = pageOf(params.get('page'))
  const open = (next: { tab?: string; kind?: string; page?: number }) => setParams({
    ...(next.tab === 'reads' ? { tab: 'reads' } : {}),
    ...(next.kind ? { kind: next.kind } : {}),
    ...(next.page && next.page > 1 ? { page: String(next.page) } : {}),
  })

  return (
    <Page>
      <PageHeader title={t('Audit')} description={t('What was created, changed and removed in the building, and who opened personal data, newest first.')} />
      {!me.can(Permission.AuditRead) ? <EmptyState>{t('Only the manager reads the audit of the building.')}</EmptyState> : (
        <Tabs label={t('Audit')} value={tab} onChange={(next) => open({ tab: next })} items={[
          { value: 'changes', label: t('Changes'), content: tab === 'changes' && (
            <Changes page={page} kind={params.get('kind') ?? ''} onMove={(next, kind) => open({ page: next, kind })} />
          ) },
          { value: 'reads', label: t('Reads of personal data'), content: tab === 'reads' && (
            <Reads page={page} onMove={(next) => open({ tab: 'reads', page: next })} />
          ) },
        ]} />
      )}
    </Page>
  )
}
