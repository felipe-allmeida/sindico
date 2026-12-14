import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { MonthSummary } from '../../../api/types'
import { Card } from '../../design-system/card/Card'
import { Changes } from './Changes'

type CategoryChangesCardProps = {
  before: string
  data: MonthSummary
}

export function CategoryChangesCard({ before, data }: CategoryChangesCardProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Card title={t('What changed against {{month}}', { month: before })}>
      <Changes summary={data} />
    </Card>
  )
}
