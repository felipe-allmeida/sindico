import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useContract, useObligations, useStatement, useSurveys, useTicketSummary, useVisits } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { features, shownContract } from '../../app/features'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { Page } from '../../components/design-system/page/Page'
import { currentMonth } from '../../lib/dates'
import { averageLabel } from '../../lib/labels'
import { visitsTitle } from '../../lib/report'
import { ReceiptLine } from '../../components/features/finance/ReceiptLine'
import { ObligationsLine } from '../../components/features/building/ObligationsLine'
import { VisitsLine } from '../../components/features/service/VisitsLine'
import { Promised } from '../../components/features/commitments/Promised'
import { CommitmentsMonthNav } from '../../components/features/commitments/CommitmentsMonthNav'
import { Commitments } from '../../components/features/commitments/Commitments'
import { Commitment } from '../../components/features/commitments/Commitment'
import { Written } from '../../components/features/commitments/Written'

/** A paragraph that takes the size of the text around it. */
const line = { m: 0 }

export function CommitmentsPage() {
  const { t } = useTranslation()
  const [month, setMonth] = useState(currentMonth())
  const contract = useContract(month)
  const terms = contract.data && shownContract(contract.data)
  const summary = useTicketSummary(month, terms?.responseEnabled === true)
  const statement = useStatement(month, terms?.receiptsEnabled === true)
  const visits = useVisits(month, terms?.visitsEnabled === true)
  const obligations = useObligations(terms?.obligationsEnabled === true)
  const surveys = useSurveys(features.survey)
  const lastSurvey = surveys.data?.find((s) => s.closedAt !== null && s.result !== null)

  return (
    <Page>
      <PageHeader title={t('Commitments')} description={t('What the management promised to the building and how each promise is being kept. Everyone in the building sees this screen.')} />

      <Promised contract={contract.data} />

      <CommitmentsMonthNav month={month} setMonth={setMonth} />

      {contract.isError && <ErrorNote>{errorMessage(contract.error)}</ErrorNote>}
      {terms && (terms.responseEnabled || terms.receiptsEnabled || terms.visitsEnabled) && (
        <Commitments>
          {terms.responseEnabled && (
            <Commitment title={t('Answer in {{count}} business hours', { count: summary.data?.targetHours ?? terms.responseHours })} percent={summary.data?.onTimePercent ?? null} to="/tickets" link={t('See requests')} loading={summary.isPending}>
              {summary.data && (() => {
                const { onTime, late, overdue, targetHours } = summary.data
                const judged = onTime + late + overdue
                return (
                  <Box component="p" sx={[line, judged === 0 && { color: 'text.secondary' }]}>
                    {judged === 0
                      ? t('No request reached the deadline in this month.')
                      : <Box component="b" sx={{ fontWeight: 600 }}>{t('{{onTime}} of {{count}} requests answered within {{hours}} business hours.', { onTime, count: judged, hours: targetHours })}</Box>}
                    {overdue > 0 && <Box component="b" sx={{ fontWeight: 600, color: 'error.main' }}> {t('{{count}} late without an answer.', { count: overdue })}</Box>}
                  </Box>
                )
              })()}
            </Commitment>
          )}

          {terms.receiptsEnabled && (
            <Commitment title={t('Every expense with a receipt')} percent={statement.data?.receiptPercent ?? null} to="/accounts" link={t('See accounts')} loading={statement.isPending}>
              {statement.data && <ReceiptLine expenses={statement.data.expenses} withReceipt={statement.data.withReceipt} percent={statement.data.receiptPercent} />}
            </Commitment>
          )}

          {terms.visitsEnabled && (
            <Commitment title={visitsTitle(terms.visitsCount, terms.visitsPeriod)} percent={visits.data?.keptPercent ?? null} to="/visits" link={t('See visits')} loading={visits.isPending}>
              {visits.data && <VisitsLine visits={visits.data} />}
            </Commitment>
          )}
        </Commitments>
      )}

      {terms && terms.custom.length > 0 && <Written contract={terms} month={month} />}

      {/* The space above the heading is padding: the page spaces its blocks with margins of its own. */}
      {(terms?.obligationsEnabled || features.survey) && <Typography variant="title" component="h2" sx={{ pt: 1 }}>{t('As it stands today')}</Typography>}
      <Commitments>
        {terms?.obligationsEnabled && (
          <Commitment title={t('Obligations of the building up to date')} value={obligations.data ? String(obligations.data.overdue) : '—'}
            unit={obligations.data ? t('overdue', { count: obligations.data.overdue }) : undefined}
            to="/obligations" link={t('See obligations')} loading={obligations.isPending}>
            {obligations.data && <ObligationsLine open={obligations.data.open} overdue={obligations.data.overdue} dueSoon={obligations.data.dueSoon} />}
          </Commitment>
        )}

        {features.survey && <Commitment title={t('Satisfaction of the residents')} value={lastSurvey?.result ? averageLabel(lastSurvey.result) : '—'}
          unit={lastSurvey ? t('out of 5') : undefined} to="/survey" link={t('See surveys')} loading={surveys.isPending}>
          {surveys.data && (lastSurvey?.result
            ? <Box component="p" sx={line}>{lastSurvey.answers === 0
              ? t('Nobody answered "{{title}}".', { title: lastSurvey.title })
              : t('{{percent}}% satisfied in "{{title}}", with {{count}} answers.', { percent: lastSurvey.result.satisfiedPercent, title: lastSurvey.title, count: lastSurvey.answers })}</Box>
            : <Box component="p" sx={[line, { color: 'text.secondary' }]}>{t('No survey has been closed yet.')}</Box>)}
        </Commitment>}
      </Commitments>
    </Page>
  )
}
