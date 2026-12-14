import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Card } from '../../design-system/card/Card'
import { EmptyState } from '../../design-system/empty-state/EmptyState'
import { Button } from '../../design-system/button/Button'

type MissingStatementCardProps = {
  writes: boolean
}

export function MissingStatementCard({ writes }: MissingStatementCardProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Card>
      <EmptyState action={writes && <Button variant="contained" to="/accounts/import">{t('Import statement')}</Button>}>
        {writes
          ? t('No statement was imported yet. Import the Excel file of the administrator and the balance of each account shows here.')
          : t('No statement was imported yet. The balance of each account shows here when the team imports one.')}
      </EmptyState>
    </Card>
  )
}
