import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { useFinancePanel } from '../../../api/queries'
import type { FinancePanel } from '../../../api/types'
import { shortDate } from '../../../lib/dates'
import { compactCents } from './home'
import { Kpi, KpiCell } from './Kpi'

/** Sums what was informed, or nothing when no account informed it. */
function sumOf(values: (number | null)[]): number | null {
  const informed = values.filter((value): value is number => value !== null)
  return informed.length === 0 ? null : informed.reduce((sum, value) => sum + value, 0)
}

function positionOf(panel: FinancePanel) {
  return {
    balance: sumOf(panel.accounts.map((a) => a.balanceCents)),
    late: sumOf(panel.accounts.map((a) => a.delinquencyCents)),
    lastDay: panel.accounts.map((a) => a.balanceOn).filter((day): day is string => day !== null).sort().pop(),
  }
}

/*
 * The balance and the late fees of all the accounts summed, as the last statements informed them. Only who reads the
 * accounts sees them, so each tile asks for the panel of the accounts itself (one request for both), and shows nothing
 * it did not inform. The statements tell where the accounts stand today, not a month before, so there is no change.
 */

/** The balance of all the accounts in the last statements. */
export function BalanceKpi(): ReactElement | null {
  const { t } = useTranslation()
  const panel = useFinancePanel()
  if (!panel.data) return null
  const { balance, lastDay } = positionOf(panel.data)
  if (balance === null) return null

  return (
    <KpiCell>
      <Kpi to="/accounts/panel" label={t('Balance of the accounts')} value={compactCents(balance)}
        context={lastDay ? t('statement up to {{date}}', { date: shortDate(lastDay) }) : undefined} />
    </KpiCell>
  )
}

/** What the units owe in late fees, summed over the accounts, as the last statements informed it. */
export function LateFeesKpi(): ReactElement | null {
  const { t } = useTranslation()
  const panel = useFinancePanel()
  if (!panel.data) return null
  const { late } = positionOf(panel.data)
  if (late === null) return null

  return (
    <KpiCell>
      <Kpi to="/accounts/panel" label={t('Late fees owed')} value={compactCents(late)} context={t('in the last statement')} />
    </KpiCell>
  )
}
