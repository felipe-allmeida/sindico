import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useObligations, useStatement, useSurveys, useTicketSummary, useVisits } from '../api/queries'
import { Button, Loading, Ring } from '../components/ui'
import { currentMonth, monthName, shiftMonth } from '../lib/dates'
import { averageLabel } from '../lib/labels'
import { ReceiptLine } from './AccountsPage'
import { ObligationsLine } from './ObligationsPage'
import { VisitsLine } from './VisitsPage'

export function CommitmentsPage() {
  const { t } = useTranslation()
  const [month, setMonth] = useState(currentMonth())
  const summary = useTicketSummary(month)
  const statement = useStatement(month)
  const visits = useVisits(month)
  const obligations = useObligations()
  const surveys = useSurveys()
  const lastSurvey = surveys.data?.find((s) => s.closedAt !== null && s.result !== null)

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="text-[32px] leading-tight">{t('Commitments')}</h1>
        <p className="text-muted">{t('What the management promised to the building and how each promise is being kept. Everyone in the building sees this screen.')}</p>
      </header>

      <nav aria-label={t('Month')} className="flex items-center gap-3">
        <Button variant="ghost" aria-label={t('Previous month')} onClick={() => setMonth(shiftMonth(month, -1))}>‹</Button>
        <b className="min-w-[11rem] text-center font-display text-[19px] first-letter:uppercase">{monthName(month)}</b>
        <Button variant="ghost" aria-label={t('Next month')} disabled={month >= currentMonth()} onClick={() => setMonth(shiftMonth(month, 1))}>›</Button>
      </nav>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        <Commitment title={t('Answer in 4 business hours')} percent={summary.data?.onTimePercent ?? null} to="/tickets" link={t('See requests')} loading={summary.isPending}>
          {summary.data && (() => {
            const { onTime, late, overdue, targetHours } = summary.data
            const judged = onTime + late + overdue
            return (
              <p className={judged === 0 ? 'text-muted' : undefined}>
                {judged === 0
                  ? t('No request reached the deadline in this month.')
                  : <b className="font-semibold">{t('{{onTime}} of {{count}} requests answered within {{hours}} business hours.', { onTime, count: judged, hours: targetHours })}</b>}
                {overdue > 0 && <b className="font-semibold text-danger"> {t('{{count}} late without an answer.', { count: overdue })}</b>}
              </p>
            )
          })()}
        </Commitment>

        <Commitment title={t('Every expense with a receipt')} percent={statement.data?.receiptPercent ?? null} to="/accounts" link={t('See accounts')} loading={statement.isPending}>
          {statement.data && <ReceiptLine expenses={statement.data.expenses} withReceipt={statement.data.withReceipt} percent={statement.data.receiptPercent} />}
        </Commitment>

        <Commitment title={t('A visit every week')} percent={visits.data?.keptPercent ?? null} to="/visits" link={t('See visits')} loading={visits.isPending}>
          {visits.data && <VisitsLine kept={visits.data.kept} missed={visits.data.missed} percent={visits.data.keptPercent} />}
        </Commitment>
      </div>

      <h2 className="mt-2 text-[17px] font-bold">{t('As it stands today')}</h2>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        <Commitment title={t('Obligations of the building up to date')} value={obligations.data ? String(obligations.data.overdue) : '—'}
          unit={obligations.data ? t('overdue', { count: obligations.data.overdue }) : undefined}
          to="/obligations" link={t('See obligations')} loading={obligations.isPending}>
          {obligations.data && <ObligationsLine open={obligations.data.open} overdue={obligations.data.overdue} dueSoon={obligations.data.dueSoon} />}
        </Commitment>

        <Commitment title={t('Satisfaction of the residents')} value={lastSurvey?.result ? averageLabel(lastSurvey.result) : '—'}
          unit={lastSurvey ? t('out of 5') : undefined} to="/survey" link={t('See surveys')} loading={surveys.isPending}>
          {surveys.data && (lastSurvey?.result
            ? <p>{lastSurvey.answers === 0
              ? t('Nobody answered "{{title}}".', { title: lastSurvey.title })
              : t('{{percent}}% satisfied in "{{title}}", with {{count}} answers.', { percent: lastSurvey.result.satisfiedPercent, title: lastSurvey.title, count: lastSurvey.answers })}</p>
            : <p className="text-muted">{t('No survey has been closed yet.')}</p>)}
        </Commitment>
      </div>
    </div>
  )
}

function Commitment({ title, value, percent, unit, to, link, loading, children }: {
  title: string; value?: string; percent?: number | null; unit?: string; to: string; link: string; loading: boolean; children: ReactNode
}) {
  return (
    <section className="flex flex-col rounded-2xl border border-line bg-surface p-5">
      <h2 className="text-[15px] font-semibold text-muted">{title}</h2>
      {loading ? <Loading /> : (
        <>
          {percent !== undefined ? <div className="mt-3"><Ring percent={percent} size={104} /></div> : (
            <p className="mt-2 flex items-baseline gap-2">
              <b className="font-display text-[40px] font-bold leading-none">{value}</b>
              {unit && <span className="text-muted">{unit}</span>}
            </p>
          )}
          <div className="mt-3 text-[14.5px]">{children}</div>
        </>
      )}
      <Link to={to} className="mt-auto pt-3 text-[14.5px] underline underline-offset-4">{link} ›</Link>
    </section>
  )
}
