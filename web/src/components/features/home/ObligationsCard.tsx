import type { Obligations } from '../../../api/types'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Card } from '../../design-system/card/Card'
import { ObligationsLine } from '../building/ObligationsLine'

type ObligationsCardProps = {
  obligations: Obligations
}

export function ObligationsCard({ obligations }: ObligationsCardProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Card title={t('Obligations of the building')}
      action={{ label: t('See obligations'), to: '/commitments?tab=deadlines' }}>
      <ObligationsLine open={obligations.open} overdue={obligations.overdue} dueSoon={obligations.dueSoon} pending={obligations.pending} />
    </Card>
  )
}
