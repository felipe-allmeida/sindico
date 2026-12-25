import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { useAnswerSurvey } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { Survey } from '../../../api/types'
import { visuallyHidden } from '../../../theme/theme'
import { Button } from '../../design-system/button/Button'
import { Column } from '../../design-system/column/Column'
import { Row } from '../../design-system/row/Row'
import { Card } from '../../design-system/card/Card'
import { Done, useDone } from '../../design-system/done/Done'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Textarea } from '../../design-system/textarea/Textarea'
import { scoreLabel, scores } from '../../../lib/labels'
import { answerSchema, type AnswerForm } from '../../../lib/schemas'

type AnswerCardProps = {
  survey: Survey
}

export function AnswerCard({ survey }: AnswerCardProps): ReactElement {
  const { t } = useTranslation()
  const answer = useAnswerSurvey()
  const [score, setScore] = useState<number | null>(survey.myScore)
  const [missing, setMissing] = useState(false)
  const [done, setDone] = useDone()
  const form = useForm<AnswerForm>({ resolver: zodResolver(answerSchema), defaultValues: { comment: survey.myComment ?? '' } })
  const error = form.formState.errors.comment?.message

  const send = form.handleSubmit(({ comment }) => {
    if (score !== null) answer.mutate({ id: survey.id, score, comment }, { onSuccess: () => setDone(t('Answer recorded. Thank you.')) })
  })

  function submit(event: React.FormEvent) {
    setMissing(score === null)
    void send(event)
  }

  return (
    <Card title={survey.title}>
      <Box component="form" onSubmit={submit} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Row autoColumns={{ minWidth: 360 }} alignItems="flex-start">
          <Column><Stack spacing={2}>
            <Box component="fieldset" sx={{ m: 0, p: 0, border: 0, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Typography component="legend" sx={{ p: 0, mb: 1, fontWeight: 600 }}>{t('How satisfied are you with the management of the building?')}</Typography>
              <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 1 }}>
                {scores.map((value) => (
                  <Box component="label" key={value}
                    sx={[
                      {
                        display: 'flex', flex: 1, cursor: 'pointer', alignItems: 'center', gap: { xs: 1, sm: 0.25 }, borderRadius: 1, border: 1, px: 1.5, py: 1,
                        flexDirection: { sm: 'column' }, textAlign: { sm: 'center' }, '&:has(:focus-visible)': { outline: '2px solid', outlineColor: 'primary.main' },
                      },
                      score === value ? { borderColor: 'primary.main', bgcolor: 'primary.soft' } : { borderColor: 'divider', '&:hover': { borderColor: 'primary.main' } },
                    ]}>
                    <Box component="input" type="radio" name="score" value={value} checked={score === value} sx={visuallyHidden}
                      onChange={() => { setScore(value); setMissing(false) }} />
                    <Typography component="b" variant="heading" sx={{ lineHeight: 1 }}>{value}</Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary' }}>{scoreLabel(value)}</Typography>
                  </Box>
                ))}
              </Box>
              {missing && <Typography variant="caption" component="p" sx={{ fontWeight: 600, color: 'error.main' }}>{t('Choose a score.')}</Typography>}
            </Box>
          </Stack></Column>
          <Column><Stack spacing={2}>
            <Field label={t('Comment (optional)')} htmlFor="survey-comment" error={error}
              hint={t('The management team reads the comments without seeing who wrote them.')}>
              <Textarea id="survey-comment" rows={3} aria-invalid={!!error} {...form.register('comment')} />
            </Field>
          </Stack></Column>
        </Row>
        {answer.isError && <ErrorNote>{errorMessage(answer.error)}</ErrorNote>}
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
          <Button variant="contained" type="submit" fullWidth={false} disabled={answer.isPending}>{survey.myScore === null ? t('Send answer') : t('Change answer')}</Button>
          {done && <Done>{done}</Done>}
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            {survey.myScore === null
              ? t('You can change your answer while the survey is open.')
              : t('You answered {{score}}. You can change it while the survey is open.', { score: survey.myScore })}
          </Typography>
        </Box>
      </Box>
    </Card>
  )
}
