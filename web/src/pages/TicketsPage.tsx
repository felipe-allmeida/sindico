import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useMembers, useOpenTicket, useTickets, useUnits } from '../api/queries'
import { errorMessage } from '../api/client'
import { Permission, type Ticket, type TicketStatus } from '../api/types'
import { useCurrentUser } from '../app/me'
import { Button, Card, ErrorNote, Field, Loading, Tag, cx, inputClass } from '../components/ui'
import { categories, categoryLabel, responseLabel, responseTone, ticketStatusLabel, ticketStatuses, unitLabel } from '../lib/labels'
import { newTicketSchema, type NewTicketForm } from '../lib/schemas'

export function TicketsPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const team = me.can(Permission.TicketsHandle)
  const [status, setStatus] = useState<TicketStatus | ''>('')
  const [opening, setOpening] = useState(false)
  const tickets = useTickets(status)
  const members = useMembers(team && me.can(Permission.MembersRead))
  const units = useUnits(team && me.can(Permission.UnitsRead))

  const names = new Map((members.data ?? []).map((m) => [m.userId, m.name]))
  const unitsOf = new Map<string, string[]>()
  for (const unit of units.data ?? [])
    for (const r of unit.residents) unitsOf.set(r.userId, [...(unitsOf.get(r.userId) ?? []), unitLabel(unit)])

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[32px] leading-tight">{team ? t('Requests') : t('My requests')}</h1>
          <p className="text-muted">{t('The team answers within 4 business hours, Monday to Friday, 8 am to 6 pm.')}</p>
        </div>
        {!opening && <Button onClick={() => setOpening(true)}>{t('Open request')}</Button>}
      </header>

      {opening && <NewTicket onClose={() => setOpening(false)} />}

      <div role="group" aria-label={t('Filter by status')} className="flex flex-wrap gap-2">
        {(['', ...ticketStatuses] as const).map((s) => (
          <button key={s || 'all'} type="button" aria-pressed={status === s} onClick={() => setStatus(s)}
            className={cx('rounded-full border px-3 py-1 text-[14.5px] font-semibold', status === s ? 'border-accent bg-accent-soft text-accent' : 'border-line text-muted hover:border-accent')}>
            {s ? ticketStatusLabel(s) : t('All')}
          </button>
        ))}
      </div>

      {tickets.isPending && <Loading />}
      {tickets.isError && <ErrorNote>{errorMessage(tickets.error)}</ErrorNote>}
      {tickets.data?.length === 0 && <p className="text-muted">{status ? t('No request with this status.') : t('No requests yet.')}</p>}
      {tickets.data && tickets.data.length > 0 && (
        <Card>
          <ul className="flex flex-col divide-y divide-line">
            {tickets.data.map((ticket) => (
              <TicketRow key={ticket.id} ticket={ticket}
                opener={team ? [names.get(ticket.openedByUserId), ...(unitsOf.get(ticket.openedByUserId) ?? [])].filter(Boolean).join(' · ') : ''} />
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}

function TicketRow({ ticket, opener }: { ticket: Ticket; opener: string }) {
  const { t } = useTranslation()
  return (
    <li className="py-3 first:pt-0 last:pb-0">
      <Link to={`/tickets/${ticket.id}`} className="-mx-2 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg px-2 py-1 hover:bg-accent-soft">
        <span className="min-w-0 flex-1 basis-56">
          <b className="block truncate font-semibold">{ticket.subject}</b>
          <span className="flex flex-wrap items-center gap-2 text-[13.5px] text-muted">
            <span>{t('Protocol {{number}}', { number: ticket.number })}</span>
            <Tag>{categoryLabel(ticket.category)}</Tag>
            {opener && <span>{opener}</span>}
          </span>
        </span>
        <span className="text-[14px] text-muted">{ticketStatusLabel(ticket.status)}</span>
        <ResponseBadge ticket={ticket} />
      </Link>
    </li>
  )
}

const tone = {
  good: 'bg-good-soft text-good',
  wait: 'bg-flag-soft text-flag',
  bad: 'bg-danger-soft text-danger',
}

/** Where the request stands against the response deadline, always in words and never by color alone. */
export function ResponseBadge({ ticket }: { ticket: Ticket }) {
  return (
    <span className={cx('whitespace-nowrap rounded-full px-2.5 py-0.5 text-[13.5px] font-semibold', tone[responseTone(ticket.responseState)])}>
      {responseLabel(ticket)}
    </span>
  )
}

function NewTicket({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const open = useOpenTicket()
  const form = useForm<NewTicketForm>({ resolver: zodResolver(newTicketSchema), defaultValues: { subject: '', category: 'Maintenance', body: '' } })
  const errors = form.formState.errors

  const submit = form.handleSubmit(async (values) => {
    const created = await open.mutateAsync(values).catch(() => null)
    if (created) navigate(`/tickets/${created.id}`)
  })

  return (
    <Card title={t('Open request')}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_220px]">
          <Field label={t('Subject')} htmlFor="subject" error={errors.subject?.message}>
            <input id="subject" className={inputClass} aria-invalid={!!errors.subject} {...form.register('subject')} />
          </Field>
          <Field label={t('Category')} htmlFor="category">
            <select id="category" className={inputClass} {...form.register('category')}>
              {categories.map((c) => <option key={c} value={c}>{categoryLabel(c)}</option>)}
            </select>
          </Field>
        </div>
        <Field label={t('What happened')} htmlFor="body" error={errors.body?.message}
          hint={t('For an emergency, such as a gas leak or a stuck elevator, call the emergency phone instead.')}>
          <textarea id="body" rows={4} className={inputClass} aria-invalid={!!errors.body} {...form.register('body')} />
        </Field>
        {open.isError && <ErrorNote>{errorMessage(open.error)}</ErrorNote>}
        <div className="flex gap-2">
          <Button type="submit" disabled={open.isPending}>{t('Send request')}</Button>
          <Button variant="ghost" onClick={onClose}>{t('Cancel')}</Button>
        </div>
      </form>
    </Card>
  )
}
