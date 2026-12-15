import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'

/** How many expenses of the month have a receipt, in words. */
export type ReceiptLineProps = { expenses: number; withReceipt: number; percent: number | null }

export function ReceiptLine({ expenses, withReceipt, percent }: ReceiptLineProps): ReactElement {
  const { t } = useTranslation()
  if (percent === null) return <Typography sx={{ color: 'text.secondary' }}>{t('No expenses in this month.')}</Typography>
  const missing = expenses - withReceipt
  return (
    <Typography>
      <Box component="b" sx={{ fontWeight: 600 }}>{t('{{withReceipt}} of {{count}} expenses with a receipt ({{percent}}%).', { withReceipt, count: expenses, percent })}</Box>{' '}
      {missing > 0 && <Box component="span" sx={{ fontWeight: 600, color: 'warning.dark' }}>{t('{{count}} without a receipt.', { count: missing })}</Box>}
    </Typography>
  )
}
