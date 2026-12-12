import { useState, type ReactElement } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useMembers, useOpenTicket, useTickets, useUnits } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission, type TicketStatus } from '../../api/types'
import { useCurrentUser } from '../../app/me'
import { Button } from '../../components/base/Button'
import { Card } from '../../components/base/Card'
import { ErrorNote } from '../../components/base/ErrorNote'
import { List } from '../../components/base/List'
import { Loading } from '../../components/base/Loading'
import { Page } from '../../components/base/Page'
import { PageHeader } from '../../components/composed/PageHeader'
import { NewTicket } from '../../components/features/tickets/NewTicket'
import { TicketRow } from '../../components/features/tickets/TicketRow'
import { cx } from '../../lib/cx'
import { ticketStatusLabel, ticketStatuses, unitLabel } from '../../lib/labels'
import type { NewTicketForm } from '../../lib/schemas'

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
        {!opening && <Button onClick={() => setOpening(true)}>{t('Open request')}</Button>}
      </PageHeader>

      {opening && <NewTicket onSubmit={send} onClose={() => setOpening(false)} pending={open.isPending}
        error={open.isError ? errorMessage(open.error) : undefined} />}

      <div role="group" aria-label={t('Filter by status')} className="flex flex-wrap gap-2">
        {(['', ...ticketStatuses] as const).map((s) => (
          <button key={s || 'all'} type="button" aria-pressed={status === s} onClick={() => setStatus(s)}
            className={cx('rounded-full border px-3 py-1 text-small font-semibold', status === s ? 'border-accent bg-accent-soft text-accent' : 'border-line text-muted hover:border-accent')}>
            {s ? ticketStatusLabel(s) : t('All')}
          </button>
        ))}
      </div>

      {tickets.isPending && <Loading />}
      {tickets.isError && <ErrorNote>{errorMessage(tickets.error)}</ErrorNote>}
      {tickets.data?.length === 0 && <p className="text-muted">{status ? t('No request with this status.') : t('No requests yet.')}</p>}
      {tickets.data && tickets.data.length > 0 && (
        <Card>
          <List>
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
