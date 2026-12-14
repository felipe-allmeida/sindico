import type { ReactElement } from 'react'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import type { Visits } from '../../../api/types'
import { Card } from '../../design-system/card/Card'
import { VisitsLine } from '../service/VisitsLine'
import { Weeks } from './Weeks'

type VisitWeeksCardProps = {
  visits: Visits
}

export function VisitWeeksCard({ visits }: VisitWeeksCardProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Card title={t('Weeks of the month')}>
      <VisitsLine visits={visits} />
      <Weeks weeks={visits.weeks} />
      <Typography variant="caption" component="p" sx={{ mt: 1.5, color: 'text.secondary' }}>{t('A week runs from Monday to Sunday and counts in the month of its Monday.')}</Typography>
    </Card>
  )
}
