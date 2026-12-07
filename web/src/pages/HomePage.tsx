import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useDashboard, useMyUnits, useNotices, useObligations, useStatement, useTicketSummary } from '../api/queries'
import { errorMessage } from '../api/client'
import { Permission } from '../api/types'
import { useCurrentUser } from '../app/me'
import { Card, ErrorNote, Loading } from '../components/ui'
import { currentMonth, longToday, monthName, monthYear, whenLabel } from '../lib/dates'
import { ReceiptLine } from './AccountsPage'
import { ObligationsLine } from './ObligationsPage'
import { greetingName, kindLabel, unitLabel } from '../lib/labels'

export function HomePage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const manages = me.can(Permission.UnitsRead)
  const dashboard = useDashboard(manages)
  const mine = useMyUnits()
  const summary = useTicketSummary()
  const statement = useStatement('', me.can(Permission.FinanceRead))
  const notices = useNotices(me.can(Permission.BuildingRead))
  const obligations = useObligations(me.can(Permission.BuildingRead))

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h1 className="text-[32px] leading-tight">{t('Hello, {{name}}', { name: greetingName(me.name) })}</h1>
        <p className="text-muted">{longToday()}</p>
      </header>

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

      {summary.data && (() => {
        const { onTime, late, overdue, running, onTimePercent, targetHours } = summary.data
        const judged = onTime + late + overdue
        return (
          <Card title={t('Answers to requests in {{month}}', { month: monthYear(new Date().toISOString()) })}
            action={<Link to="/tickets" className="text-[14.5px] underline underline-offset-4">{t('See requests')}</Link>}>
            <p className="font-display text-[40px] font-bold leading-none">{onTimePercent === null ? '—' : `${onTimePercent}%`}</p>
            <p className="mt-2 text-muted">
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
          </Card>
        )
      })()}

      {statement.data && (
        <Card title={t('Accounts of {{month}}', { month: monthName(currentMonth()) })}
          action={<Link to="/accounts" className="text-[14.5px] underline underline-offset-4">{t('See accounts')}</Link>}>
          <ReceiptLine expenses={statement.data.expenses} withReceipt={statement.data.withReceipt} percent={statement.data.receiptPercent} />
        </Card>
      )}

      {obligations.data && (
        <Card title={t('Obligations of the building')}
          action={<Link to="/obligations" className="text-[14.5px] underline underline-offset-4">{t('See obligations')}</Link>}>
          <ObligationsLine open={obligations.data.open} overdue={obligations.data.overdue} dueSoon={obligations.data.dueSoon} />
        </Card>
      )}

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
