import { Link, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useContract, useObligations, useProcurements, useStatement, useSurveys, useTicketSummary, useVisits } from '../../api/queries'
import { features, shownContract } from '../../app/features'
import { useCurrentUser } from '../../app/me'
import { Button } from '../../components/base/Button'
import { Loading } from '../../components/base/Loading'
import { StatusTag } from '../../components/base/StatusTag'
import { currentMonth, monthName, monthOrCurrent, shiftMonth, todayISO, fullDate } from '../../lib/dates'
import { averageLabel } from '../../lib/labels'
import { reportRows, reportStateLabel, reportTone } from '../../lib/report'

/** The service report of a month: each promise of the contract next to what happened, made to be printed. */
export function ReportPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  // The month lives in the address, so a reload, the way back and a link sent to someone open the same report.
  const [params, setParams] = useSearchParams()
  const month = monthOrCurrent(params.get('month'))
  const setMonth = (next: string) => setParams({ month: next }, { replace: true })
  const contract = useContract(month)
  const summary = useTicketSummary(month)
  const terms = contract.data && shownContract(contract.data)
  const statement = useStatement(month, terms?.receiptsEnabled === true)
  const visits = useVisits(month, features.visits)
  const procurements = useProcurements(terms?.quotesEnabled === true)
  const obligations = useObligations()
  const surveys = useSurveys(features.survey)
  const lastSurvey = surveys.data?.find((s) => s.closedAt !== null && s.result !== null)

  const ready = terms && summary.data && (!features.visits || visits.data) && obligations.data && (!terms.receiptsEnabled || statement.data) && (!terms.quotesEnabled || procurements.data)
  const rows = ready
    ? reportRows({ month, contract: terms, summary: summary.data!, visits: visits.data!, statement: statement.data, procurements: procurements.data, obligations: obligations.data! })
    : null
  const kept = rows?.filter((r) => r.state === 'kept').length ?? 0
  const judged = rows?.filter((r) => r.state !== 'none').length ?? 0

  return (
    <div className="flex max-w-[900px] flex-col gap-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-display leading-tight">{t('Service report')}</h1>
          <p className="text-muted first-letter:uppercase">{t('{{building}}, {{month}}', { building: me.condoName, month: monthName(month) })}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <Button variant="ghost" aria-label={t('Previous month')} onClick={() => setMonth(shiftMonth(month, -1))}>‹</Button>
          <Button variant="ghost" aria-label={t('Next month')} disabled={month >= currentMonth()} onClick={() => setMonth(shiftMonth(month, 1))}>›</Button>
          <Button onClick={() => window.print()}>{t('Print')}</Button>
        </div>
      </header>

      {!rows ? <Loading /> : (
        <>
          <p className="rounded-card border border-line bg-surface p-5 text-title">
            {judged === 0
              ? t('There was nothing to measure in this month yet.')
              : <b className="font-semibold">{t('{{kept}} of {{count}} promises kept in the month.', { kept, count: judged })}</b>}
          </p>

          <div className="overflow-x-auto rounded-card border border-line bg-surface">
            <table className="w-full min-w-[620px] border-collapse text-left text-small">
              <thead>
                <tr className="border-b border-line text-caption text-muted">
                  <th scope="col" className="px-4 py-3 font-semibold">{t('What was promised')}</th>
                  <th scope="col" className="px-4 py-3 font-semibold">{t('What happened')}</th>
                  <th scope="col" className="px-4 py-3 font-semibold">{t('Standing')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.key} className="border-b border-line last:border-0">
                    <th scope="row" className="px-4 py-3 align-top font-semibold">{row.promise}</th>
                    <td className="px-4 py-3 align-top">{row.result}</td>
                    <td className="px-4 py-3 align-top">
                      <StatusTag tone={reportTone(row.state)}>
                        {reportStateLabel(row.state)}
                      </StatusTag>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {features.survey && <section className="rounded-card border border-line bg-surface p-5">
            <h2 className="text-body font-semibold text-muted">{t('Satisfaction of the residents')}</h2>
            <p className="mt-1">
              {lastSurvey?.result
                ? lastSurvey.answers === 0
                  ? t('Nobody answered "{{title}}".', { title: lastSurvey.title })
                  : t('Average {{average}} out of 5 in "{{title}}", with {{count}} answers.', { average: averageLabel(lastSurvey.result), title: lastSurvey.title, count: lastSurvey.answers })
                : t('No survey has been closed yet.')}
            </p>
          </section>}

          <p className="text-caption text-muted">
            {t('Issued on {{date}}. Requests, visits, receipts and hirings are those of the month; obligations are as they stand on the day of issue. Each request is judged against the deadline in force when it was opened.', { date: fullDate(todayISO()) })}
          </p>
          <p className="print:hidden"><Link to="/commitments" className="underline underline-offset-4">‹ {t('Back to commitments')}</Link></p>
        </>
      )}
    </div>
  )
}
