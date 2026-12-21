import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { errorMessage } from '../../../api/client'
import { useChanges } from '../../../api/queries'
import { Card } from '../../design-system/card/Card'
import { DataTable } from '../../design-system/data-table/DataTable'
import { EmptyState } from '../../design-system/empty-state/EmptyState'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { List } from '../../design-system/list/List'
import { SearchField } from '../../design-system/search-field/SearchField'
import { Select } from '../../design-system/select/Select'
import { Skeleton } from '../../design-system/skeleton/Skeleton'
import { containsText } from './accessLog'
import { AuditPages, pageSize, pagesOf } from './AuditPages'
import { changedKinds, describeChange, type ChangeRow } from './changeLog'

export type ChangesProps = {
  page: number
  /** The only kind of thing to list, or empty for all of them; a kind the screen does not know is taken as all of them. */
  kind: string
  /** The text searched in the records of the page on the screen. */
  query: string
  onMove: (page: number, kind: string) => void
  onSearch: (query: string) => void
}

/** What was created, changed and removed in the building, newest first, with who did it and each value before and after. */
export function Changes({ page, kind: asked, query, onMove, onSearch }: ChangesProps): ReactElement {
  const { t } = useTranslation()
  const kinds = changedKinds()
  // A kind from an old or mistyped link never reaches the API: the list opens with every kind.
  const kind = kinds.some((option) => option.value === asked) ? asked : ''
  const log = useChanges(page, pageSize, kind)
  const rows = (log.data ?? []).map(describeChange)
  const shown = rows.filter((row) => containsText([row.who, row.source, row.action, row.what, ...row.details], query))
  const pages = pagesOf(page, log.data)

  return (
    <Stack sx={{ gap: 2, pt: 2 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: 1 }}>
        <SearchField label={t('Search by person or change')} value={query} onChange={onSearch} />
        <Box sx={{ flex: { xs: '1 0 100%', sm: '0 0 auto' }, minWidth: 220 }}>
          <Select label={t('What')} value={kind} onChange={(next) => onMove(1, next)} options={[{ value: '', label: t('Everything') }, ...kinds]} />
        </Box>
      </Box>

      {log.isPending && <Skeleton rows={6} />}
      {log.isError && <ErrorNote>{errorMessage(log.error)}</ErrorNote>}
      {log.data && rows.length === 0 && (
        <EmptyState>{page > 1 ? t('No records on this page.') : kind ? t('No record with this filter.') : t('No change was recorded yet.')}</EmptyState>
      )}
      {rows.length > 0 && (
        <Card>
          {shown.length === 0 ? <EmptyState>{t('No record with this filter.')}</EmptyState> : <ChangeList rows={shown} />}
          {query !== '' && pages > 1 && (
            <Typography variant="caption" component="p" sx={{ mt: 1.5, color: 'text.secondary' }}>{t('The search looks at the records of this page.')}</Typography>
          )}
        </Card>
      )}

      <AuditPages page={page} pages={pages} onChange={(next) => onMove(next, kind)} />
    </Stack>
  )
}

/** The values of a change, one on each line. */
function Details({ row }: { row: ChangeRow }): ReactElement {
  return <>{row.details.map((line) => <Box key={line} component="span" sx={{ display: 'block', overflowWrap: 'anywhere' }}>{line}</Box>)}</>
}

/** The changes as a table on a wide screen and as a list on a phone. */
function ChangeList({ rows }: { rows: ChangeRow[] }): ReactElement {
  const { t } = useTranslation()
  return (
    <>
      <Box sx={{ display: { xs: 'none', md: 'block' } }}>
        <DataTable caption={t('Changes in the building')} rows={rows} getRowId={(row) => row.id} columns={[
          { id: 'when', header: t('When'), renderCell: (row) => <Box component="span" sx={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{row.when}</Box> },
          { id: 'who', header: t('Who'), rowHeader: true, renderCell: (row) => (
            <>
              <Box component="b" sx={{ display: 'block', fontWeight: 600 }}>{row.who}</Box>
              <Typography component="span" variant="caption" sx={{ color: 'text.secondary' }}>{row.source}</Typography>
            </>
          ) },
          { id: 'action', header: t('Action'), renderCell: (row) => row.action },
          { id: 'what', header: t('What'), renderCell: (row) => <Box component="span" sx={{ overflowWrap: 'anywhere' }}>{row.what}</Box> },
          { id: 'details', header: t('Data'), renderCell: (row) => <Details row={row} /> },
        ]} />
      </Box>
      <Box sx={{ display: { md: 'none' } }}>
        <List dividers aria-label={t('Changes in the building')}>
          {rows.map((row) => (
            <li key={row.id}>
              <Box component="b" sx={{ display: 'block', fontWeight: 600, overflowWrap: 'anywhere' }}>{row.action} {row.what}</Box>
              {row.details.length > 0 && <Typography variant="body2" component="div" sx={{ color: 'text.secondary' }}><Details row={row} /></Typography>}
              <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>{row.who} · {row.when} · {row.source}</Typography>
            </li>
          ))}
        </List>
      </Box>
    </>
  )
}
