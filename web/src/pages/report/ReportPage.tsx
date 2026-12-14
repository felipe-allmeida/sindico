import Box from '@mui/material/Box'
import MuiLink from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import type { Theme } from '@mui/material/styles'
import { Link, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useContract, useObligations, useProcurements, useStatement, useSurveys, useTicketSummary, useVisits } from '../../api/queries'
import { features, shownContract } from '../../app/features'
import { useCurrentUser } from '../../app/session/me'
import { noPrint } from '../../theme/theme'
import { Button } from '../../components/design-system/button/Button'
import { Loading } from '../../components/design-system/loading/Loading'
import { StatusTag } from '../../components/design-system/status-tag/StatusTag'
import { currentMonth, monthName, monthOrCurrent, shiftMonth, todayISO, fullDate } from '../../lib/dates'
import { averageLabel } from '../../lib/labels'
import { reportRows, reportStateLabel, reportTone } from '../../lib/report'

/** A block of the report: a surface with a line around it and the corners of a card. */
const box = { borderRadius: 2, border: 1, borderColor: 'divider', bgcolor: 'background.paper' }
/** A cell of the table of promises. */
const cell = { px: 2, py: 1.5 }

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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, maxWidth: 900 }}>
      <Box component="header" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1.5 }}>
        <div>
          <Typography variant="display" component="h1" sx={{ lineHeight: 1.25 }}>{t('Service report')}</Typography>
          <Typography sx={{ color: 'text.secondary', '&::first-letter': { textTransform: 'uppercase' } }}>{t('{{building}}, {{month}}', { building: me.condoName, month: monthName(month) })}</Typography>
        </div>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, ...noPrint }}>
          <Button variant="outlined" color="inherit" aria-label={t('Previous month')} onClick={() => setMonth(shiftMonth(month, -1))}>‹</Button>
          <Button variant="outlined" color="inherit" aria-label={t('Next month')} disabled={month >= currentMonth()} onClick={() => setMonth(shiftMonth(month, 1))}>›</Button>
          <Button variant="contained" onClick={() => window.print()}>{t('Print')}</Button>
        </Box>
      </Box>

      {!rows ? <Loading /> : (
        <>
          {/* The size of a title in the font and weight of the text: only the count is bold. */}
          <Typography variant="title" component="p" sx={[box, { p: 2.5, fontFamily: (theme: Theme) => theme.typography.fontFamily, fontWeight: 400 }]}>
            {judged === 0
              ? t('There was nothing to measure in this month yet.')
              : <Box component="b" sx={{ fontWeight: 600 }}>{t('{{kept}} of {{count}} promises kept in the month.', { kept, count: judged })}</Box>}
          </Typography>

          <Box sx={[box, { overflowX: 'auto' }]}>
            <Box component="table" sx={{ width: '100%', minWidth: 620, borderCollapse: 'collapse', textAlign: 'left', typography: 'body2' }}>
              <thead>
                <Box component="tr" sx={{ borderBottom: 1, borderColor: 'divider', typography: 'caption', color: 'text.secondary' }}>
                  <Box component="th" scope="col" sx={[cell, { fontWeight: 600 }]}>{t('What was promised')}</Box>
                  <Box component="th" scope="col" sx={[cell, { fontWeight: 600 }]}>{t('What happened')}</Box>
                  <Box component="th" scope="col" sx={[cell, { fontWeight: 600 }]}>{t('Standing')}</Box>
                </Box>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <Box component="tr" key={row.key} sx={{ borderBottom: 1, borderColor: 'divider', '&:last-child': { borderBottom: 0 } }}>
                    <Box component="th" scope="row" sx={[cell, { verticalAlign: 'top', fontWeight: 600 }]}>{row.promise}</Box>
                    <Box component="td" sx={[cell, { verticalAlign: 'top' }]}>{row.result}</Box>
                    <Box component="td" sx={[cell, { verticalAlign: 'top' }]}>
                      <StatusTag tone={reportTone(row.state)}>
                        {reportStateLabel(row.state)}
                      </StatusTag>
                    </Box>
                  </Box>
                ))}
              </tbody>
            </Box>
          </Box>

          {features.survey && <Box component="section" sx={[box, { p: 2.5 }]}>
            <Typography component="h2" sx={{ fontFamily: (theme: Theme) => theme.typography.title.fontFamily, fontWeight: 600, color: 'text.secondary' }}>{t('Satisfaction of the residents')}</Typography>
            <Typography sx={{ mt: 0.5 }}>
              {lastSurvey?.result
                ? lastSurvey.answers === 0
                  ? t('Nobody answered "{{title}}".', { title: lastSurvey.title })
                  : t('Average {{average}} out of 5 in "{{title}}", with {{count}} answers.', { average: averageLabel(lastSurvey.result), title: lastSurvey.title, count: lastSurvey.answers })
                : t('No survey has been closed yet.')}
            </Typography>
          </Box>}

          <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>
            {t('Issued on {{date}}. Requests, visits, receipts and hirings are those of the month; obligations are as they stand on the day of issue. Each request is judged against the deadline in force when it was opened.', { date: fullDate(todayISO()) })}
          </Typography>
          <Typography sx={noPrint}><MuiLink component={Link} to="/commitments" sx={{ textUnderlineOffset: 4 }}>‹ {t('Back to commitments')}</MuiLink></Typography>
        </>
      )}
    </Box>
  )
}
