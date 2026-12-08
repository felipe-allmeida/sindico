import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useDashboard, useMyUnits, useNotices, useObligations, useStatement, useSurveys, useTicketSummary, useTickets, useVisits } from '../api/queries'
import { errorMessage } from '../api/client'
import { Permission } from '../api/types'
import { features } from '../app/features'
import { useCurrentUser } from '../app/me'
import { Card, ErrorNote, Loading, Ring, cx, toneClass } from '../components/ui'
import { currentMonth, longToday, monthName, monthYear, whenLabel } from '../lib/dates'
import { ReceiptLine } from './AccountsPage'
import { ObligationsLine } from './ObligationsPage'
import { VisitsLine } from './VisitsPage'
import { ServicePanel } from './ServicePanel'
import { ResponseBadge } from './TicketsPage'
import { recentEvents, type BuildingEvent, type EventKind } from '../lib/timeline'
import { visitsTitle } from '../lib/report'
import { greetingName, kindLabel, unitLabel, weekLabel, weekStateLabel, weekTone } from '../lib/labels'

const eventsShown = 6
const requestsShown = 4
/** Good news in green; what is only information in the colour of the site. */
const eventDot: Record<EventKind, string> = { notice: 'bg-accent', visit: 'bg-good', opened: 'bg-accent', answered: 'bg-good', resolved: 'bg-good' }

export function HomePage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const manages = me.can(Permission.UnitsRead)
  const dashboard = useDashboard(manages)
  const mine = useMyUnits()
  const summary = useTicketSummary()
  const statement = useStatement('', features.accounts && me.can(Permission.FinanceRead))
  const visits = useVisits('', features.visits && me.can(Permission.ServiceRead))
  const tickets = useTickets('')
  const notices = useNotices(me.can(Permission.BuildingRead))
  const obligations = useObligations(me.can(Permission.BuildingRead))
  // The team is the one being evaluated, so only the others are invited to answer.
  const surveys = useSurveys(features.survey && me.can(Permission.ServiceRead) && !me.can(Permission.ServiceWrite))
  const toAnswer = surveys.data?.find((s) => s.closedAt === null && s.myScore === null)
  const events = recentEvents({ notices: notices.data, visits: visits.data?.items, tickets: tickets.data }, eventsShown)
  const eventText = (event: BuildingEvent) => {
    switch (event.kind) {
      case 'notice': return t('Notice: {{title}}', { title: event.subject })
      case 'visit': return t('Visit recorded: {{notes}}', { notes: event.subject })
      case 'opened': return t('Request opened: {{subject}}', { subject: event.subject })
      case 'answered': return t('Request answered: {{subject}}', { subject: event.subject })
      case 'resolved': return t('Request resolved: {{subject}}', { subject: event.subject })
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h1 className="text-[32px] leading-tight">{t('Hello, {{name}}', { name: greetingName(me.name) })}</h1>
        <p className="text-muted">{longToday()}</p>
      </header>

      {toAnswer && (
        <Card title={t('Satisfaction survey open')} className="border-accent">
          <p className="text-muted">{t('"{{title}}" is waiting for your answer. It takes one minute.', { title: toAnswer.title })}</p>
          <Link to="/survey" className="mt-3 inline-block font-semibold text-accent underline underline-offset-4">{t('Answer the survey')}</Link>
        </Card>
      )}

      {notices.data && notices.data.length > 0 && (
        <Card title={t('Notices')} action={<Link to="/notices" className="text-[14.5px] underline underline-offset-4">{t('See all notices')}</Link>}>
          <ul className="flex flex-col divide-y divide-line">
            {notices.data.slice(0, 3).map((notice) => (
              <li key={notice.id} className="py-2.5 first:pt-0 last:pb-0">
                <b className="font-semibold">{notice.title}</b> <span className="text-[13.5px] text-muted">{whenLabel(notice.publishedAt)}</span>
                <p className="line-clamp-2 whitespace-pre-wrap text-muted">{notice.body}</p>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {me.can(Permission.TicketsHandle) && <ServicePanel />}

      {manages && dashboard.isPending && <Loading />}
      {dashboard.isError && <ErrorNote>{errorMessage(dashboard.error)}</ErrorNote>}
      {dashboard.data && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Tile to="/units" value={dashboard.data.units} label={t('Units')} />
          <Tile to="/units" value={dashboard.data.unitsWithoutResident} label={t('Units without anyone linked')}
            hint={t('Nobody in these units can open a request yet.')} />
          <Tile to="/people" value={dashboard.data.residents} label={t('People linked to a unit')} />
        </div>
      )}
      {dashboard.data?.units === 0 && me.can(Permission.UnitsWrite) && (
        <Card title={t('Start with the units')}>
          <p className="text-muted">{t('Register the apartments of the building, then the people of each one.')}</p>
          <Link to="/units" className="mt-3 inline-block font-semibold text-accent underline underline-offset-4">{t('Register units')}</Link>
        </Card>
      )}

      {/* The cards share the row evenly, so a part switched off never leaves an empty column. */}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,340px),1fr))] gap-3">
      {summary.data && (() => {
        const { onTime, late, overdue, running, onTimePercent, targetHours } = summary.data
        const judged = onTime + late + overdue
        return (
          <Card title={t('Answers to requests in {{month}}', { month: monthYear(new Date().toISOString()) })}
            action={<Link to="/tickets" className="text-[14.5px] underline underline-offset-4">{t('See requests')}</Link>}>
            <div className="flex items-center gap-4">
            <Ring percent={onTimePercent} />
            <div className="min-w-0 text-[14.5px]">
            <p className="text-muted">
              {judged === 0
                ? t('No request has reached the deadline this month yet.')
                : t('{{onTime}} of {{count}} requests answered within {{hours}} business hours.', { onTime, count: judged, hours: targetHours })}
            </p>
            {(overdue > 0 || running > 0) && (
              <p className="mt-1 text-[14.5px]">
                {overdue > 0 && <b className="font-semibold text-danger">{t('{{count}} late without an answer.', { count: overdue })} </b>}
                {running > 0 && <span className="text-muted">{t('{{count}} waiting, still on time.', { count: running })}</span>}
              </p>
            )}
            <p className="mt-2 text-[13px] text-muted">{t('Everyone in the building sees this number.')}</p>
            </div>
            </div>
          </Card>
        )
      })()}

      {statement.data && (
        <Card title={t('Accounts of {{month}}', { month: monthName(currentMonth()) })}
          action={<Link to="/accounts" className="text-[14.5px] underline underline-offset-4">{t('See accounts')}</Link>}>
          <div className="flex items-center gap-4">
            <Ring percent={statement.data.receiptPercent} />
            <div className="min-w-0 text-[14.5px]"><ReceiptLine expenses={statement.data.expenses} withReceipt={statement.data.withReceipt} percent={statement.data.receiptPercent} /></div>
          </div>
        </Card>
      )}

      {visits.data && (
        <Card title={visitsTitle(visits.data.required, visits.data.period)}
          action={<Link to="/visits" className="text-[14.5px] underline underline-offset-4">{t('See visits')}</Link>}>
          <div className="flex items-center gap-4">
            <Ring percent={visits.data.keptPercent} />
            <div className="min-w-0 text-[14.5px]"><VisitsLine visits={visits.data} /></div>
          </div>
          <ul aria-label={t('Weeks of the month')} className="mt-3 flex flex-wrap gap-1.5">
            {visits.data.weeks.map((week) => (
              <li key={week.start} className={cx('rounded-lg px-2.5 py-1 text-[13px]', toneClass[weekTone(week.state)])}>
                <span className="tabular-nums">{weekLabel(week)}</span> · <b className="font-semibold">{weekStateLabel(week.state)}</b>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {obligations.data && (
        <Card title={t('Obligations of the building')}
          action={<Link to="/obligations" className="text-[14.5px] underline underline-offset-4">{t('See obligations')}</Link>}>
          <ObligationsLine open={obligations.data.open} overdue={obligations.data.overdue} dueSoon={obligations.data.dueSoon} />
        </Card>
      )}
      </div>

      <div className={cx('grid grid-cols-1 gap-3', tickets.data && events.length > 0 && 'xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]')}>
        {tickets.data && (
          <Card title={me.can(Permission.TicketsHandle) ? t('Requests') : t('My requests')}
            action={<Link to="/tickets" className="text-[14.5px] underline underline-offset-4">{t('See requests')}</Link>}>
            {tickets.data.length === 0 ? <p className="text-muted">{t('No requests yet.')}</p> : (
              <ul className="flex flex-col divide-y divide-line">
                {tickets.data.slice(0, requestsShown).map((ticket) => (
                  <li key={ticket.id}>
                    <Link to={`/tickets/${ticket.id}`} className="-mx-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-lg px-2 py-2.5 hover:bg-accent-soft">
                      <span className="min-w-0 truncate font-semibold">{ticket.subject}</span>
                      <ResponseBadge ticket={ticket} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}
        {events.length > 0 && (
          <Card title={t('Latest events')}>
            <ol className="flex flex-col gap-3">
              {events.map((event) => (
                <li key={event.key} className="flex gap-3">
                  <span aria-hidden className={cx('mt-1.5 h-2.5 w-2.5 flex-none rounded-full', eventDot[event.kind])} />
                  <Link to={event.to} className="min-w-0 hover:underline">
                    <span className="line-clamp-2">{eventText(event)}</span>
                    <span className="block text-[13px] text-muted">{whenLabel(event.at)}</span>
                  </Link>
                </li>
              ))}
            </ol>
          </Card>
        )}
      </div>

      <Card title={t('Your unit')}>
        {mine.isPending && <Loading />}
        {mine.isError && <ErrorNote>{errorMessage(mine.error)}</ErrorNote>}
        {mine.data?.length === 0 && <p className="text-muted">{t('You are not linked to a unit of this condo.')}</p>}
        {mine.data && mine.data.length > 0 && (
          <ul className="flex flex-col gap-2">
            {mine.data.map((unit) => (
              <li key={unit.id} className="flex items-baseline gap-3">
                <b className="font-display text-[22px]">{unitLabel(unit)}</b>
                <span className="text-muted">{kindLabel(unit.kind)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}

function Tile({ to, value, label, hint }: { to: string; value: number; label: string; hint?: string }) {
  const { t } = useTranslation()
  return (
    <Link to={to} className="flex flex-col rounded-2xl border border-line bg-surface p-4 hover:border-accent">
      <span className="font-display text-[30px] font-bold leading-none">{value}</span>
      <span className="mt-2 font-semibold">{label}</span>
      {hint && value > 0 && <span className="text-[13px] text-muted">{hint}</span>}
      <span className="mt-2 text-[13.5px] text-muted">{t('See list')} ›</span>
    </Link>
  )
}
