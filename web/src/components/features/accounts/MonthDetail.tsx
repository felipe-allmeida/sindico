import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { EntryCategory, Statement } from '../../../api/types'
import { EmptyState } from '../../design-system/empty-state/EmptyState'
import { LinearProgress } from '../../design-system/linear-progress/LinearProgress'
import { Link } from '../../design-system/link/Link'
import { monthName } from '../../../lib/dates'
import { entryCategoryLabel } from '../../../lib/labels'
import { formatCents } from '../../../lib/money'
import { summaryAddress } from './accountAddress'

/** The expenses of a month added up by category, the largest first; cancelled entries are left out. */
export function expensesByCategory(statement: Statement, account: string | null): { category: EntryCategory; cents: number }[] {
  const sums = new Map<EntryCategory, number>()
  for (const entry of statement.entries) {
    if (entry.kind !== 'Expense' || entry.voided || (account !== null && entry.account !== account)) continue
    sums.set(entry.category, (sums.get(entry.category) ?? 0) + entry.amountCents)
  }
  return [...sums].map(([category, cents]) => ({ category, cents })).sort((a, b) => b.cents - a.cents)
}

type MonthDetailProps = {
  statement: Statement
  account: string | null
}

/** Where the money of a month went, category by category, and the way to the summary of the month. */
export function MonthDetail({ statement, account }: MonthDetailProps): ReactElement {
  const { t } = useTranslation()
  const name = monthName(statement.month)
  const categories = expensesByCategory(statement, account)
  const largest = categories[0]?.cents ?? 0

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, bgcolor: 'background.default', p: 2 }}>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('Where the money went in {{month}}', { month: name })}</Typography>
      {categories.length === 0 ? <EmptyState>{t('No expenses in this month.')}</EmptyState> : (
        <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
          {categories.map(({ category, cents }) => (
            <Box component="li" key={category} sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', columnGap: 1.5, rowGap: 0.5, alignItems: 'center' }}>
              <span>{entryCategoryLabel(category)}</span>
              <Box component="span" sx={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{formatCents(cents)}</Box>
              <Box sx={{ gridColumn: '1 / -1' }}>
                <LinearProgress variant="determinate" value={largest === 0 ? 0 : (cents / largest) * 100} color="inherit"
                  label={t('{{category}} against the largest expense of the month', { category: entryCategoryLabel(category) })} />
              </Box>
            </Box>
          ))}
        </Box>
      )}
      <Link to={summaryAddress(statement.month, account)} variant="body2">{t('Open the summary of {{month}}', { month: name })} ›</Link>
    </Box>
  )
}
