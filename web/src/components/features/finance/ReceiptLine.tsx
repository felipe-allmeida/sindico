import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'

/** How many expenses of the month have a receipt, in words. */
export type ReceiptLineProps = { expenses: number; withReceipt: number; percent: number | null }

export function ReceiptLine({ expenses, withReceipt, percent }: ReceiptLineProps): ReactElement {
  const { t } = useTranslation()
  if (percent === null) return <p className="text-muted">{t('No expenses in this month.')}</p>
  const missing = expenses - withReceipt
  return (
    <p>
      <b className="font-semibold">{t('{{withReceipt}} of {{count}} expenses with a receipt ({{percent}}%).', { withReceipt, count: expenses, percent })}</b>{' '}
      {missing > 0 && <span className="font-semibold text-danger">{t('{{count}} without a receipt.', { count: missing })}</span>}
    </p>
  )
}
