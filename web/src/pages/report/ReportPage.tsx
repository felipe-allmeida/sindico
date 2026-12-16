import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useBrand, useContract, useObligations, useProcurements, useStatement, useSurveys, useTicketSummary, useVisits } from '../../api/queries'
import { features, shownContract } from '../../app/features'
import { useCurrentUser } from '../../app/session/me'
import { noPrint } from '../../theme/theme'
import { Button } from '../../components/design-system/button/Button'
import { Loading } from '../../components/design-system/loading/Loading'
import { currentMonth, monthName, monthOrCurrent, shiftMonth } from '../../lib/dates'
import { reportRows } from '../../lib/report'
import { ReportResults } from '../../components/features/report/ReportResults'
import { ReportBrand } from '../../components/features/report/ReportBrand'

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
  const brand = useBrand()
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
      <Box component="header" sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
        {/* Who provides the service, when the manager registered it; without it the report starts at its title. */}
        {brand.data && <ReportBrand brand={brand.data} />}
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1.5 }}>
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
      </Box>

      {!rows ? <Loading /> : (
        <ReportResults judged={judged} kept={kept} rows={rows} lastSurvey={lastSurvey} />
      )}
    </Box>
  )
}
