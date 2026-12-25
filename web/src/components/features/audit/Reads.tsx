import Stack from '@mui/material/Stack'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { errorMessage } from '../../../api/client'
import { useAccessLog } from '../../../api/queries'
import { EmptyState } from '../../design-system/empty-state/EmptyState'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Pager } from '../../design-system/pager/Pager'
import { Skeleton } from '../../design-system/skeleton/Skeleton'
import { describeAccess, isOpenedKind, openedKinds } from './accessLog'
import { AuditBar, type AuditFilterValues } from './AuditBar'
import { periodDays, rolesOf } from './auditFilters'
import { AuditLines } from './AuditLines'

export type ReadsProps = {
  page: number
  filters: AuditFilterValues & {
    /** The kind of thing opened, or empty for everything. */
    what: string
  }
  onFilter: (values: Record<string, string>) => void
  onClear: () => void
  onPage: (page: number) => void
}

/**
 * Who opened personal data of the building, by day, newest first: the access log the LGPD asks for. What the same
 * person opened more than once in a day is one line, with how many times.
 */
export function Reads({ page, filters, onFilter, onClear, onPage }: ReadsProps): ReactElement {
  const { t } = useTranslation()
  // A kind of thing from an old or mistyped link never reaches the server.
  const what = isOpenedKind(filters.what) ? filters.what : ''
  const log = useAccessLog({
    page, ...periodDays(filters.period, filters.from, filters.to), roles: rolesOf(filters.who), q: filters.q, resources: what ? [what] : [],
  })
  const lines = (log.data?.items ?? []).map(describeAccess)

  return (
    <Stack sx={{ gap: 2, pt: 2 }}>
      <AuditBar filters={filters} search={t('Name of the person')} total={log.data?.total} onFilter={onFilter} onClear={onClear} choices={[
        { name: 'what', label: t('What was opened'), all: t('Everything that was opened'), value: what, options: openedKinds() },
      ]} />
      {log.isPending && <Skeleton rows={6} />}
      {log.isError && <ErrorNote>{errorMessage(log.error)}</ErrorNote>}
      {log.data && lines.length === 0 && <EmptyState>{log.data.total > 0 ? t('No records on this page.') : t('No record with these filters.')}</EmptyState>}
      {lines.length > 0 && (
        <AuditLines caption={t('Reads of personal data')} lines={lines} did={t('What was opened')} shows={t('Data seen')} render={(line) => line.data} />
      )}
      <Pager label={t('Pages of the audit')} page={page} total={log.data?.total ?? 0} onChange={onPage} />
    </Stack>
  )
}
