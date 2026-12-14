import type { Survey } from '../../../api/types'
import type { ReactElement } from 'react'
import MuiLink from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import { Link as RouterLink } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Card } from '../../design-system/card/Card'
import { stepLink } from './home'

type SurveyInvitationCardProps = {
  toAnswer: Survey
}

export function SurveyInvitationCard({ toAnswer }: SurveyInvitationCardProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Card title={t('Satisfaction survey open')} highlight>
      <Typography sx={{ color: 'text.secondary' }}>{t('"{{title}}" is waiting for your answer. It takes one minute.', { title: toAnswer.title })}</Typography>
      <MuiLink component={RouterLink} to="/survey" sx={stepLink}>{t('Answer the survey')}</MuiLink>
    </Card>
  )
}
