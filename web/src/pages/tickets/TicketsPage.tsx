import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Typography from '@mui/material/Typography'
import { useState, type ReactElement } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useMembers, useOpenTicket, useTickets, useUnits } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission, type TicketStatus } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { Button } from '../../components/design-system/button/Button'
import { Card } from '../../components/design-system/card/Card'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { List } from '../../components/design-system/list/List'
import { Loading } from '../../components/design-system/loading/Loading'
import { Page } from '../../components/design-system/page/Page'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { NewTicket } from '../../components/features/tickets/NewTicket'
import { TicketRow } from '../../components/features/tickets/TicketRow'
import { ticketStatusLabel, ticketStatuses, unitLabel } from '../../lib/labels'
import type { NewTicketForm } from '../../lib/schemas'

/** A status to filter by, as a pill; the one picked is filled with the colour of the site. */
const filterSx = {
  borderRadius: 999, border: 1, borderColor: 'divider', px: 1.5, py: 0.5, typography: 'body2', fontWeight: 600, color: 'text.secondary',
  '&:hover': { borderColor: 'primary.main' },
  '&[aria-pressed="true"]': { borderColor: 'primary.main', bgcolor: 'primary.soft', color: 'primary.main' },
} as const

export function TicketsPage(): ReactElement {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const navigate = useNavigate()
  const team = me.can(Permission.TicketsHandle)
  // The status picked lives in the address, so it survives a reload, the way back from a request and a shared link.
  const [params, setParams] = useSearchParams()
  const picked = params.get('status')
  const status: TicketStatus | '' = ticketStatuses.find((s) => s === picked) ?? ''
  const setStatus = (next: TicketStatus | '') => setParams(next ? { status: next } : {}, { replace: true })
  const [opening, setOpening] = useState(false)
  const tickets = useTickets(status)
  const open = useOpenTicket()
  const members = useMembers(team && me.can(Permission.MembersRead))
  const units = useUnits(team && me.can(Permission.UnitsRead))

  const names = new Map((members.data ?? []).map((m) => [m.userId, m.name]))
  const unitsOf = new Map<string, string[]>()
  for (const unit of units.data ?? [])
    for (const r of unit.residents) unitsOf.set(r.userId, [...(unitsOf.get(r.userId) ?? []), unitLabel(unit)])

  async function send(values: NewTicketForm) {
    const created = await open.mutateAsync(values).catch(() => null)
    if (created) navigate(`/tickets/${created.id}`)
  }

  return (
    <Page>
      <PageHeader title={team ? t('Requests') : t('My requests')} description={t('The team answers within 4 business hours, Monday to Friday, 8 am to 6 pm.')}>
        {!opening && <Button variant="contained" onClick={() => setOpening(true)}>{t('Open request')}</Button>}
      </PageHeader>

      {opening && <NewTicket onSubmit={send} onClose={() => setOpening(false)} pending={open.isPending}
        error={open.isError ? errorMessage(open.error) : undefined} />}

      <Box role="group" aria-label={t('Filter by status')} sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
        {(['', ...ticketStatuses] as const).map((s) => (
          <ButtonBase key={s || 'all'} type="button" aria-pressed={status === s} onClick={() => setStatus(s)} sx={filterSx}>
            {s ? ticketStatusLabel(s) : t('All')}
          </ButtonBase>
        ))}
      </Box>

      {tickets.isPending && <Loading />}
      {tickets.isError && <ErrorNote>{errorMessage(tickets.error)}</ErrorNote>}
      {tickets.data?.length === 0 && <Typography sx={{ color: 'text.secondary' }}>{status ? t('No request with this status.') : t('No requests yet.')}</Typography>}
      {tickets.data && tickets.data.length > 0 && (
        <Card>
          <List dividers>
            {tickets.data.map((ticket) => (
              <TicketRow key={ticket.id} ticket={ticket}
                opener={team ? [names.get(ticket.openedByUserId), ...(unitsOf.get(ticket.openedByUserId) ?? [])].filter(Boolean).join(' · ') : ''} />
            ))}
          </List>
        </Card>
      )}
    </Page>
  )
}
