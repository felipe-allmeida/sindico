import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import { useTranslation } from 'react-i18next'
import { useConfirmImport } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { StatementImport } from '../../../api/types'
import { Button } from '../../design-system/button/Button'
import { Card } from '../../design-system/card/Card'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { monthName } from '../../../lib/dates'
import { Overview } from './Overview'

type StatementConfirmationCardProps = {
  done: StatementImport | undefined
  shown: StatementImport
  accounts: string[]
  confirm: ReturnType<typeof useConfirmImport>
  fund: boolean
  file: File | null
  account: string
  restart: () => void
}

export function StatementConfirmationCard({ done, shown, accounts, confirm, fund, file, account, restart }: StatementConfirmationCardProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Card title={done ? t('Statement imported') : t('2. Check and confirm')}>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Overview statement={shown} done={!!done} accounts={accounts} />
        {confirm.isError && <ErrorNote>{errorMessage(confirm.error)}</ErrorNote>}
        {!done && (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            <Button variant="contained" disabled={(shown.new === 0 && !fund) || confirm.isPending} onClick={() => file && confirm.mutate({ file, account })}>
              {confirm.isPending ? t('Importing…') : fund ? t('Record the balance of the fund') : t('Import {{count}} entries', { count: shown.new })}
            </Button>
            <Button variant="outlined" color="inherit" onClick={restart}>{t('Choose another file')}</Button>
          </Box>
        )}
        {done && (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            <Button variant="contained" to={`/accounts/summary?month=${done.lastDate.slice(0, 7)}`}>{t('See the summary of {{month}}', { month: monthName(done.lastDate.slice(0, 7)) })}</Button>
            <Button variant="outlined" color="inherit" onClick={restart}>{t('Import another file')}</Button>
          </Box>
        )}
      </Box>
    </Card>
  )
}
