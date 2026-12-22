import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { errorMessage } from '../../../api/client'
import { useAccessLog, useMembers } from '../../../api/queries'
import { Permission } from '../../../api/types'
import { useCurrentUser } from '../../../app/session/me'
import { Card } from '../../design-system/card/Card'
import { DataTable } from '../../design-system/data-table/DataTable'
import { EmptyState } from '../../design-system/empty-state/EmptyState'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { List } from '../../design-system/list/List'
import { SearchField } from '../../design-system/search-field/SearchField'
import { Select } from '../../design-system/select/Select'
import { Skeleton } from '../../design-system/skeleton/Skeleton'
import { describeAccess, matches, type AccessRow } from './accessLog'
import { AuditPages, pageSize, pagesOf } from './AuditPages'

const unique = (values: string[]) => [...new Set(values)].sort((a, b) => a.localeCompare(b))

/** The filters of the reads, all of them looking only at the records of the page on the screen. */
export type ReadsFilters = {
  /** The text searched. */
  q: string
  /** The person who opened the data, or empty for everyone. */
  who: string
  /** What was opened, or empty for everything. */
  what: string
}

export type ReadsProps = {
  page: number
  filters: ReadsFilters
  /** Moves to another page; the people and the data of the page before are no longer choices there. */
  onMove: (page: number) => void
  onFilter: (filters: Partial<ReadsFilters>) => void
}

/** Who opened personal data of the building, newest first: the access log the LGPD asks for. */
export function Reads({ page, filters, onMove, onFilter }: ReadsProps): ReactElement {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const log = useAccessLog(page, pageSize)
  const members = useMembers(me.can(Permission.MembersRead))

  const names = new Map((members.data ?? []).map((m) => [m.userId, m.name]))
  const rows = (log.data ?? []).map((entry) => describeAccess(entry, names, me.condoName))
  const people = unique(rows.map((r) => r.who))
  const data = unique(rows.map((r) => r.what))
  // A person or a datum that is not on this page, as from an old link, is no filter: the choice shows everything.
  const who = people.includes(filters.who) ? filters.who : ''
  const what = data.includes(filters.what) ? filters.what : ''
  const query = filters.q
  const shown = rows.filter((row) => (!who || row.who === who) && (!what || row.what === what) && matches(row, query))
  const pages = pagesOf(page, log.data)
  const filtered = query !== '' || who !== '' || what !== ''

  return (
    <Stack sx={{ gap: 2, pt: 2 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: 1 }}>
        <SearchField label={t('Search by person or data')} value={query} onChange={(q) => onFilter({ q })} />
        <Box sx={{ display: 'flex', gap: 1, flex: { xs: '1 0 100%', sm: '0 0 auto' } }}>
          <Box sx={{ flex: 1, minWidth: 150 }}>
            <Select label={t('Who')} value={who} onChange={(next) => onFilter({ who: next })}
              options={[{ value: '', label: t('Everyone') }, ...people.map((v) => ({ value: v, label: v }))]} />
          </Box>
          <Box sx={{ flex: 1, minWidth: 150 }}>
            <Select label={t('What')} value={what} onChange={(next) => onFilter({ what: next })}
              options={[{ value: '', label: t('Everything') }, ...data.map((v) => ({ value: v, label: v }))]} />
          </Box>
        </Box>
      </Box>

      {log.isPending && <Skeleton rows={6} />}
      {log.isError && <ErrorNote>{errorMessage(log.error)}</ErrorNote>}
      {log.data && rows.length === 0 && (
        <EmptyState>{page > 1 ? t('No records on this page.') : t('No read of personal data was recorded yet.')}</EmptyState>
      )}
      {rows.length > 0 && (
        <Card>
          {shown.length === 0 ? <EmptyState>{t('No record with this filter.')}</EmptyState> : <ReadList rows={shown} />}
          {filtered && pages > 1 && (
            <Typography variant="caption" component="p" sx={{ mt: 1.5, color: 'text.secondary' }}>{t('The filters look at the records of this page.')}</Typography>
          )}
        </Card>
      )}

      <AuditPages page={page} pages={pages} onChange={onMove} />
    </Stack>
  )
}

/** The reads as a table on a wide screen and as a list on a phone. */
function ReadList({ rows }: { rows: AccessRow[] }): ReactElement {
  const { t } = useTranslation()
  return (
    <>
      <Box sx={{ display: { xs: 'none', md: 'block' } }}>
        <DataTable caption={t('Reads of personal data')} rows={rows} getRowId={(row) => row.id} columns={[
          { id: 'when', header: t('When'), renderCell: (row) => <Box component="span" sx={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{row.when}</Box> },
          { id: 'who', header: t('Who'), rowHeader: true, renderCell: (row) => (
            <>
              <Box component="b" sx={{ display: 'block', fontWeight: 600 }}>{row.who}</Box>
              <Typography component="span" variant="caption" sx={{ color: 'text.secondary' }}>{row.source}</Typography>
            </>
          ) },
          { id: 'what', header: t('Opened'), renderCell: (row) => row.what },
          { id: 'fields', header: t('Data seen'), renderCell: (row) => row.fields },
        ]} />
      </Box>
      <Box sx={{ display: { md: 'none' } }}>
        <List dividers aria-label={t('Reads of personal data')}>
          {rows.map((row) => (
            <li key={row.id}>
              <Box component="b" sx={{ display: 'block', fontWeight: 600 }}>{t('{{who}} opened {{what}}', { who: row.who, what: row.what })}</Box>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>{row.fields}</Typography>
              <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>{row.when} · {row.source}</Typography>
            </li>
          ))}
        </List>
      </Box>
    </>
  )
}
