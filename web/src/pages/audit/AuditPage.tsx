import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useState, type ReactElement } from 'react'
import { useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useAccessLog, useMembers } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { Card } from '../../components/design-system/card/Card'
import { DataTable } from '../../components/design-system/data-table/DataTable'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { List } from '../../components/design-system/list/List'
import { Page } from '../../components/design-system/page/Page'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { Pagination } from '../../components/design-system/pagination/Pagination'
import { SearchField } from '../../components/design-system/search-field/SearchField'
import { Select } from '../../components/design-system/select/Select'
import { Skeleton } from '../../components/design-system/skeleton/Skeleton'
import { describeAccess, matches, type AccessRow } from '../../components/features/audit/accessLog'

/** The reads asked of the server at a time; the server gives at most 100. */
const pageSize = 50

/** The page in the address, so a reload or a shared link opens the same one; anything else is the first. */
function pageOf(text: string | null): number {
  const page = Number(text)
  return Number.isInteger(page) && page > 1 ? page : 1
}

const unique = (values: string[]) => [...new Set(values)].sort((a, b) => a.localeCompare(b))

/** Who opened personal data of the building, newest first: the access log the LGPD asks for, read only by the manager. */
export function AuditPage(): ReactElement {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const allowed = me.can(Permission.AuditRead)
  const [params, setParams] = useSearchParams()
  const page = pageOf(params.get('page'))
  const [query, setQuery] = useState('')
  const [who, setWho] = useState('')
  const [what, setWhat] = useState('')
  const log = useAccessLog(page, pageSize, allowed)
  const members = useMembers(allowed && me.can(Permission.MembersRead))

  const names = new Map((members.data ?? []).map((m) => [m.userId, m.name]))
  const rows = (log.data ?? []).map((entry) => describeAccess(entry, names, me.condoName))
  const shown = rows.filter((row) => (!who || row.who === who) && (!what || row.what === what) && matches(row, query))
  // The server does not tell how many reads there are: a full page means there may be another one after it.
  const pages = log.data && log.data.length === pageSize ? page + 1 : page
  const filtered = query !== '' || who !== '' || what !== ''

  const goTo = (next: number) => {
    setParams(next > 1 ? { page: String(next) } : {})
    setWho('')
    setWhat('')
  }

  return (
    <Page>
      <PageHeader title={t('Audit')} description={t('Who opened personal data of the people of the building, newest first.')} />

      {!allowed && <EmptyState>{t('Only the manager reads the audit of the building.')}</EmptyState>}

      {allowed && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: 1 }}>
          <SearchField label={t('Search by person or data')} value={query} onChange={setQuery} />
          <Box sx={{ display: 'flex', gap: 1, flex: { xs: '1 0 100%', sm: '0 0 auto' } }}>
            <Box sx={{ flex: 1, minWidth: 150 }}>
              <Select label={t('Who')} value={who} onChange={setWho}
                options={[{ value: '', label: t('Everyone') }, ...unique(rows.map((r) => r.who)).map((v) => ({ value: v, label: v }))]} />
            </Box>
            <Box sx={{ flex: 1, minWidth: 150 }}>
              <Select label={t('What')} value={what} onChange={setWhat}
                options={[{ value: '', label: t('Everything') }, ...unique(rows.map((r) => r.what)).map((v) => ({ value: v, label: v }))]} />
            </Box>
          </Box>
        </Box>
      )}

      {allowed && log.isPending && <Skeleton rows={6} />}
      {log.isError && <ErrorNote>{errorMessage(log.error)}</ErrorNote>}
      {log.data && rows.length === 0 && (
        <EmptyState>{page > 1 ? t('No reads on this page.') : t('No read of personal data was recorded yet.')}</EmptyState>
      )}
      {log.data && rows.length > 0 && (
        <Card>
          {shown.length === 0 ? <EmptyState>{t('No record with this filter.')}</EmptyState> : <Reads rows={shown} />}
          {filtered && pages > 1 && (
            <Typography variant="caption" component="p" sx={{ mt: 1.5, color: 'text.secondary' }}>{t('The filters look at the records of this page.')}</Typography>
          )}
        </Card>
      )}

      {allowed && pages > 1 && (
        <Pagination label={t('Pages of the audit')} count={pages} page={page} onChange={(_event, next) => goTo(next)}
          getItemAriaLabel={(type, number, selected) => {
            if (type === 'page') return selected ? t('Page {{page}}, the one open', { page: number }) : t('Go to page {{page}}', { page: number })
            return type === 'next' ? t('Next page') : type === 'previous' ? t('Previous page') : type === 'first' ? t('First page') : t('Last page')
          }} />
      )}
    </Page>
  )
}

/** The reads as a table on a wide screen and as a list on a phone. */
function Reads({ rows }: { rows: AccessRow[] }): ReactElement {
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
