import type { Statement } from '../../../api/types'
import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import { useTranslation } from 'react-i18next'
import { Card } from '../../design-system/card/Card'
import { Ring } from '../../design-system/ring/Ring'
import { currentMonth, monthName } from '../../../lib/dates'
import { ReceiptLine } from '../finance/ReceiptLine'
import { ringRow, ringText } from './home'

type AccountsCardProps = {
  statement: Statement
}

export function AccountsCard({ statement }: AccountsCardProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Card title={t('Accounts of {{month}}', { month: monthName(currentMonth()) })}
      action={{ label: t('See accounts'), to: '/accounts' }}>
      <Box sx={ringRow}>
        <Ring percent={statement.receiptPercent} />
        <Box sx={ringText}><ReceiptLine expenses={statement.expenses} withReceipt={statement.withReceipt} percent={statement.receiptPercent} /></Box>
      </Box>
    </Card>
  )
}
