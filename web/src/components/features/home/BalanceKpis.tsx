import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { useFinancePanel } from '../../../api/queries'
import { Column } from '../../design-system/column/Column'
import { shortDate } from '../../../lib/dates'
import { compactCents } from './home'
import { Kpi } from './Kpi'

/** Sums what was informed, or nothing when no account informed it. */
function sumOf(values: (number | null)[]): number | null {
  const informed = values.filter((value): value is number => value !== null)
  return informed.length === 0 ? null : informed.reduce((sum, value) => sum + value, 0)
}

/**
 * The balance and the late fees of all the accounts summed, as the last statements informed them. Only who reads the
 * accounts sees them, so the tiles ask for the panel of the accounts themselves, and show nothing it did not inform.
 * The statements tell where the accounts stand today, not a month before, so there is no change to show.
 */
export function BalanceKpis(): ReactElement | null {
  const { t } = useTranslation()
  const panel = useFinancePanel()
  if (!panel.data) return null

  const balance = sumOf(panel.data.accounts.map((a) => a.balanceCents))
  const late = sumOf(panel.data.accounts.map((a) => a.delinquencyCents))
  const lastDay = panel.data.accounts.map((a) => a.balanceOn).filter((day): day is string => day !== null).sort().pop()

  return (
    <>
      {balance !== null && (
        <Column stretch>
          <Kpi to="/accounts/panel" label={t('Balance of the accounts')} value={compactCents(balance)}
            context={lastDay ? t('statement up to {{date}}', { date: shortDate(lastDay) }) : undefined} />
        </Column>
      )}
      {late !== null && (
        <Column stretch>
          <Kpi to="/accounts/panel" label={t('Late fees owed')} value={compactCents(late)} context={t('in the last statement')} />
        </Column>
      )}
    </>
  )
}
