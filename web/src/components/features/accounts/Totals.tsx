import { Row } from '../../design-system/row/Row'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { Statement } from '../../../api/types'
import { formatCents } from '../../../lib/money'
import { Total } from '../finance/Total'
import { ReceiptLine } from '../finance/ReceiptLine'

type TotalsProps = {
  statement: Statement
}

export function Totals({ statement }: TotalsProps): ReactElement {
  const { t } = useTranslation()
  const { incomeCents, expenseCents, resultCents, expenses, withReceipt, receiptPercent } = statement
  return (
    <>
      <Row component="dl" spacing={1.5}>
        <Total sm={4} label={t('Income')} value={formatCents(incomeCents)} />
        <Total sm={4} label={t('Expenses')} value={formatCents(expenseCents)} />
        <Total sm={4} label={t('Result of the month')} value={formatCents(resultCents)} negative={resultCents < 0} />
      </Row>
      <ReceiptLine expenses={expenses} withReceipt={withReceipt} percent={receiptPercent} />
    </>
  )
}
