import Stack from '@mui/material/Stack'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { errorMessage } from '../../../api/client'
import { useChanges } from '../../../api/queries'
import { EmptyState } from '../../design-system/empty-state/EmptyState'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Pager } from '../../design-system/pager/Pager'
import { Skeleton } from '../../design-system/skeleton/Skeleton'
import { AuditBar, type AuditFilterValues } from './AuditBar'
import { actionOptions, periodDays, rolesOf } from './auditFilters'
import { AuditLines } from './AuditLines'
import { ChangedValues } from './ChangedValues'
import { changedScreens, describeChange, kindsOf } from './changeLog'

export type ChangesProps = {
  page: number
  filters: AuditFilterValues & {
    /** The screen of the menu where the change was made, or empty for all of them. */
    screen: string
    /** What was done, as the server filters it, or empty for everything. */
    action: string
  }
  onFilter: (values: Record<string, string>) => void
  onClear: () => void
  onPage: (page: number) => void
}

/**
 * What was added, changed and removed in the building, by day, newest first: who did it, what was done in the words of
 * every day, and each value before and now. The filters and the search look at every record, on the server.
 */
export function Changes({ page, filters, onFilter, onClear, onPage }: ChangesProps): ReactElement {
  const { t } = useTranslation()
  const screens = changedScreens()
  const actions = actionOptions()
  // A screen or an action from an old or mistyped link never reaches the server: the list opens without that filter.
  const screen = screens.some((option) => option.value === filters.screen) ? filters.screen : ''
  const action = actions.some((option) => option.value === filters.action) ? filters.action : ''
  const log = useChanges({
    page, ...periodDays(filters.period, filters.from, filters.to), roles: rolesOf(filters.who), q: filters.q,
    entities: kindsOf(screen), actions: action ? [action] : [],
  })
  const lines = (log.data?.items ?? []).map(describeChange)

  return (
    <Stack sx={{ gap: 2, pt: 2 }}>
      <AuditBar filters={filters} search={t('Person, item or value')} total={log.data?.total} onFilter={onFilter} onClear={onClear} choices={[
        { name: 'screen', label: t('Screen'), all: t('All the screens'), value: screen, options: screens },
        { name: 'action', label: t('Action'), all: t('All the actions'), value: action, options: actions },
      ]} />
      {log.isPending && <Skeleton rows={6} />}
      {log.isError && <ErrorNote>{errorMessage(log.error)}</ErrorNote>}
      {log.data && lines.length === 0 && <EmptyState>{log.data.total > 0 ? t('No records on this page.') : t('No record with these filters.')}</EmptyState>}
      {lines.length > 0 && (
        <AuditLines caption={t('Changes in the building')} lines={lines} did={t('What was done')} shows={t('What changed')}
          render={(line) => <ChangedValues values={line.values} />} />
      )}
      <Pager label={t('Pages of the audit')} page={page} total={log.data?.total ?? 0} onChange={onPage} />
    </Stack>
  )
}
