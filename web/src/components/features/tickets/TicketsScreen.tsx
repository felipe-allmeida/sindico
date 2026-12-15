import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useTheme } from '@mui/material/styles'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useState, type ReactElement } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useMembers, useOpenTicket, useTickets, useUnits } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import { Permission, type TicketStatus } from '../../../api/types'
import { useCurrentUser } from '../../../app/session/me'
import { categoryLabel, ticketStatuses, unitLabel } from '../../../lib/labels'
import type { NewTicketForm } from '../../../lib/schemas'
import { Button } from '../../design-system/button/Button'
import { EmptyState } from '../../design-system/empty-state/EmptyState'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Page } from '../../design-system/page/Page'
import { PageHeader } from '../../design-system/page-header/PageHeader'
import { SearchField } from '../../design-system/search-field/SearchField'
import { Skeleton } from '../../design-system/skeleton/Skeleton'
import { Split } from '../../design-system/split/Split'
import { TicketDetail } from '../ticket/TicketDetail'
import { matches } from './matches'
import { NewTicket } from './NewTicket'
import { TicketFilters } from './TicketFilters'
import { TicketsCard } from './TicketsCard'

export type TicketsScreenProps = {
  /** The request open, from the address; without one, a wide screen opens the first of the list. */
  selectedId?: string
}

/**
 * The requests: on a wide screen the list on the left and the request open on the right; on a phone the list, or the
 * request alone when the address names one. The status and the search live in the address, so they survive a reload,
 * the way to a request and back, and a shared link.
 */
export function TicketsScreen({ selectedId }: TicketsScreenProps): ReactElement {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const navigate = useNavigate()
  const theme = useTheme()
  const wide = useMediaQuery(theme.breakpoints.up('lg'), { noSsr: true })
  const team = me.can(Permission.TicketsHandle)

  const [params, setParams] = useSearchParams()
  const picked = params.get('status')
  const status: TicketStatus | '' = ticketStatuses.find((s) => s === picked) ?? ''
  const query = params.get('q') ?? ''
  const update = (next: { status?: TicketStatus | ''; q?: string }) => {
    const values = { status, q: query, ...next }
    setParams(Object.fromEntries(Object.entries(values).filter(([, v]) => v)), { replace: true })
  }
  const search = params.toString() ? `?${params.toString()}` : ''

  const [opening, setOpening] = useState(false)
  // The whole list comes at once: the server already gives a resident only the own requests, and the counts of each status need them all.
  const tickets = useTickets('')
  const open = useOpenTicket()
  const members = useMembers(team && me.can(Permission.MembersRead))
  const units = useUnits(team && me.can(Permission.UnitsRead))

  const names = new Map((members.data ?? []).map((m) => [m.userId, m.name]))
  const unitsOf = new Map<string, string[]>()
  for (const unit of units.data ?? [])
    for (const r of unit.residents) unitsOf.set(r.userId, [...(unitsOf.get(r.userId) ?? []), unitLabel(unit)])
  const places = (userId: string) => (unitsOf.get(userId) ?? []).join(', ')
  const opener = (userId: string) => (team ? [names.get(userId), places(userId)].filter(Boolean).join(' · ') : '')

  const all = tickets.data ?? []
  const counts = { '': all.length, ...Object.fromEntries(ticketStatuses.map((s) => [s, all.filter((x) => x.status === s).length])) } as Record<TicketStatus | '', number>
  const shown = all
    .filter((x) => !status || x.status === status)
    .filter((x) => matches(query, x.subject, String(x.number), categoryLabel(x.category), opener(x.openedByUserId)))
  const openId = selectedId ?? (wide ? shown[0]?.id : undefined)
  const title = team ? t('Requests') : t('My requests')

  async function send(values: NewTicketForm) {
    const created = await open.mutateAsync(values).catch(() => null)
    if (created) { setOpening(false); navigate(`/tickets/${created.id}`) }
  }

  if (opening) return (
    <Page>
      <PageHeader title={title} />
      <Box sx={{ maxWidth: 820 }}>
        <NewTicket onSubmit={send} onClose={() => setOpening(false)} pending={open.isPending} error={open.isError ? errorMessage(open.error) : undefined} />
      </Box>
    </Page>
  )

  const list = (
    <Stack spacing={1.5} sx={{ minWidth: 0 }}>
      <PageHeader title={title}>
        <Button variant="contained" size="small" onClick={() => setOpening(true)}>{t('New request')}</Button>
      </PageHeader>
      <SearchField label={team ? t('Search by subject, unit or person') : t('Search by subject or protocol')} value={query} onChange={(q) => update({ q })} />
      <TicketFilters status={status} setStatus={(s) => update({ status: s })} counts={counts} />

      {tickets.isPending && <Skeleton rows={5} label={t('Loading the requests…')} />}
      {tickets.isError && (
        <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
          <ErrorNote>{errorMessage(tickets.error)}</ErrorNote>
          <Button variant="outlined" color="inherit" size="small" onClick={() => void tickets.refetch()}>{t('Try again')}</Button>
        </Stack>
      )}
      {tickets.data && shown.length === 0 && (
        query
          ? <EmptyState action={<Button variant="outlined" color="inherit" size="small" onClick={() => update({ q: '' })}>{t('Clear the search')}</Button>}>{t('No request matches the search.')}</EmptyState>
          : <EmptyState>{status ? t('No request with this status.') : t('No requests yet.')}</EmptyState>
      )}
      {shown.length > 0 && (
        <>
          <TicketsCard tickets={shown} places={places} team={team} selectedId={openId} search={search} showStatus={!status} />
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>{t('{{count}} requests', { count: shown.length })}</Typography>
        </>
      )}
    </Stack>
  )

  if (!wide) return selectedId ? <TicketDetail key={selectedId} id={selectedId} back={`/tickets${search}`} standalone /> : list

  return (
    <Split side="left" asideWidth={360} aside={list}>
      {openId && <TicketDetail key={openId} id={openId} back={`/tickets${search}`} />}
    </Split>
  )
}
