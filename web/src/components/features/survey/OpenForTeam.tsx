import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import { useCloseSurvey } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { Survey } from '../../../api/types'
import { Card } from '../../design-system/card/Card'
import { Confirm } from '../../design-system/confirm/Confirm'
import { Column } from '../../design-system/column/Column'
import { Row } from '../../design-system/row/Row'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { column, dayOf } from './survey'
import { Result } from './Result'
import { Comments } from './Comments'

type OpenForTeamProps = {
  survey: Survey
}

export function OpenForTeam({ survey }: OpenForTeamProps): ReactElement {
  const { t } = useTranslation()
  const close = useCloseSurvey()

  return (
    <Card title={survey.title}>
      <Box sx={column}>
        <Typography sx={{ color: 'text.secondary' }}>{t('Open since {{date}}. Residents see the result only after the survey is closed.', { date: dayOf(survey.openedAt) })}</Typography>
        <Row autoColumns={{ minWidth: 420 }} alignItems="flex-start">
          {survey.result && <Column><Result answers={survey.answers} result={survey.result} /></Column>}
          <Column><Comments survey={survey} /></Column>
        </Row>
        {close.isError && <ErrorNote>{errorMessage(close.error)}</ErrorNote>}
        <div>
          <Confirm as="ghost" label={t('Close survey')} question={t('It stops taking answers and the result is shown to the whole building.')}
            yes={t('Close now')} pending={close.isPending} onConfirm={() => close.mutate(survey.id)} />
        </div>
      </Box>
    </Card>
  )
}
