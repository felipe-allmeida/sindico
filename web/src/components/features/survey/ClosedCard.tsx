import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import type { Survey } from '../../../api/types'
import { Card } from '../../design-system/card/Card'
import { column, dayOf } from './survey'
import { Result } from './Result'
import { Comments } from './Comments'

type ClosedCardProps = {
  survey: Survey
  team: boolean
}

export function ClosedCard({ survey, team }: ClosedCardProps): ReactElement {
  const { t } = useTranslation()
  return (
    <Card title={survey.title}>
      <Box sx={column}>
        <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>{t('From {{start}} to {{end}}', { start: dayOf(survey.openedAt), end: dayOf(survey.closedAt!) })}</Typography>
        {survey.result && <Result answers={survey.answers} result={survey.result} />}
        {survey.myScore !== null && <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('Your answer: {{score}}.', { score: survey.myScore })}</Typography>}
        {team && <Comments survey={survey} />}
      </Box>
    </Card>
  )
}
