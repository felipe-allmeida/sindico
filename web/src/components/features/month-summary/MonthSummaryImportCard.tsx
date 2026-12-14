import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../design-system/button/Button'
import { Card } from '../../design-system/card/Card'
import { EmptyState } from '../../design-system/empty-state/EmptyState'

type MonthSummaryImportCardProps = {
  writes: boolean
}

export function MonthSummaryImportCard({ writes }: MonthSummaryImportCardProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Card>
      <EmptyState action={writes && <Button variant="contained" to="/accounts/import">{t('Import statement')}</Button>}>
        {t('No entries in this month.')}
      </EmptyState>
    </Card>
  )
}
