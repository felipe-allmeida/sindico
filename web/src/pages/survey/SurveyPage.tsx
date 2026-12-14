import Box from '@mui/material/Box'
import MuiLink from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import type { Theme } from '@mui/material/styles'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { useAnswerSurvey, useCloseSurvey, useOpenSurvey, useSurveyComments, useSurveys } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission, type Survey, type SurveyResult } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { visuallyHidden } from '../../theme/theme'
import { Button } from '../../components/design-system/button/Button'
import { Card } from '../../components/design-system/card/Card'
import { Confirm } from '../../components/design-system/confirm/Confirm'
import { Done, useDone } from '../../components/design-system/done/Done'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Field } from '../../components/design-system/field/Field'
import { Loading } from '../../components/design-system/loading/Loading'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { List } from '../../components/design-system/list/List'
import { ListItem } from '../../components/design-system/list-item/ListItem'
import { Textarea } from '../../components/design-system/textarea/Textarea'
import { Input } from '../../components/design-system/input/Input'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { fullDate, todayISO } from '../../lib/dates'
import { averageLabel, scoreLabel, scores } from '../../lib/labels'
import { answerSchema, newSurveySchema, type AnswerForm, type NewSurveyForm } from '../../lib/schemas'

const dayOf = (instant: string) => fullDate(todayISO(new Date(instant)))

/** Things one under the other inside a card. */
const column = { display: 'flex', flexDirection: 'column', gap: 1.5 }

export function SurveyPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const team = me.can(Permission.ServiceWrite)
  const [opening, setOpening] = useState(false)
  const surveys = useSurveys()
  const open = surveys.data?.find((s) => s.closedAt === null)
  const closed = surveys.data?.filter((s) => s.closedAt !== null) ?? []

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, maxWidth: 820 }}>
      <PageHeader title={t('Satisfaction survey')} description={t('What the residents think of the management of the building. The result of each survey is open to everyone.')}>
      {team && surveys.data && !open && !opening && <Button variant="contained" onClick={() => setOpening(true)}>{t('Open survey')}</Button>}
      </PageHeader>

      {opening && <NewSurvey onClose={() => setOpening(false)} />}

      {surveys.isPending && <Loading />}
      {surveys.isError && <ErrorNote>{errorMessage(surveys.error)}</ErrorNote>}
      {surveys.data?.length === 0 && <EmptyState>{t('No survey has been opened yet.')}</EmptyState>}
      {surveys.data && surveys.data.length > 0 && !open && !team && <EmptyState>{t('There is no open survey at the moment.')}</EmptyState>}
      {open && (team ? <OpenForTeam survey={open} /> : <AnswerCard survey={open} />)}
      {closed.map((survey) => <ClosedCard key={survey.id} survey={survey} team={team} />)}
    </Box>
  )
}

function AnswerCard({ survey }: { survey: Survey }) {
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
        <Field label={t('Comment (optional)')} htmlFor="survey-comment" error={error}
          hint={t('The management team reads the comments without seeing who wrote them.')}>
          <Textarea id="survey-comment" rows={3} aria-invalid={!!error} {...form.register('comment')} />
        </Field>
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

function OpenForTeam({ survey }: { survey: Survey }) {
  const { t } = useTranslation()
  const close = useCloseSurvey()

  return (
    <Card title={survey.title}>
      <Box sx={column}>
        <Typography sx={{ color: 'text.secondary' }}>{t('Open since {{date}}. Residents see the result only after the survey is closed.', { date: dayOf(survey.openedAt) })}</Typography>
        {survey.result && <Result answers={survey.answers} result={survey.result} />}
        <Comments survey={survey} />
        {close.isError && <ErrorNote>{errorMessage(close.error)}</ErrorNote>}
        <div>
          <Confirm as="ghost" label={t('Close survey')} question={t('It stops taking answers and the result is shown to the whole building.')}
            yes={t('Close now')} pending={close.isPending} onConfirm={() => close.mutate(survey.id)} />
        </div>
      </Box>
    </Card>
  )
}

function ClosedCard({ survey, team }: { survey: Survey; team: boolean }) {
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

/** The result of a survey: the average, the satisfied share and how many answers each score got. */
export function Result({ answers, result }: { answers: number; result: SurveyResult }) {
  const { t } = useTranslation()
  if (answers === 0) return <Typography sx={{ color: 'text.secondary' }}>{t('Nobody answered.')}</Typography>
  const most = Math.max(...result.counts)

  return (
    <Box sx={column}>
      <Typography sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 1.5, rowGap: 0.5 }}>
        <Typography component="b" variant="hero" sx={{ lineHeight: 1 }}>{averageLabel(result)}</Typography>
        <Box component="span" sx={{ color: 'text.secondary' }}>{t('out of 5, with {{count}} answers', { count: answers })}</Box>
      </Typography>
      <Typography>{t('{{percent}}% satisfied (score 4 or 5).', { percent: result.satisfiedPercent })}</Typography>
      <Box component="table" sx={{ width: '100%', maxWidth: 460, borderCollapse: 'separate', borderSpacing: '0 4px', typography: 'body2' }}>
        <Box component="caption" sx={visuallyHidden}>{t('Answers per score')}</Box>
        <tbody>
          {[...scores].reverse().map((score) => {
            const count = result.counts[score - 1] ?? 0
            return (
              <tr key={score}>
                <Box component="th" scope="row" sx={{ width: 152, whiteSpace: 'nowrap', p: 0, pr: 1.5, textAlign: 'left', fontWeight: 400, color: 'text.secondary' }}>{score} · {scoreLabel(score)}</Box>
                <Box component="td" sx={{ width: '100%', p: 0 }}>
                  <Box component="span" sx={{ display: 'block', height: 10, borderRadius: 0.75, borderTopLeftRadius: 0, borderBottomLeftRadius: 0, bgcolor: 'primary.main', width: `${most === 0 ? 0 : (count / most) * 100}%`, minWidth: count > 0 ? 4 : 0 }} />
                </Box>
                <Box component="td" sx={{ p: 0, pl: 1.5, textAlign: 'right', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{count}</Box>
              </tr>
            )
          })}
        </tbody>
      </Box>
    </Box>
  )
}

function Comments({ survey }: { survey: Survey }) {
  const { t } = useTranslation()
  const [shown, setShown] = useState(false)
  const comments = useSurveyComments(survey.id, shown)

  if (survey.answers === 0) return null
  if (!shown) {
    return (
      <div>
        <MuiLink component="button" type="button" onClick={() => setShown(true)} sx={{ typography: 'body2', fontWeight: 600, color: 'primary.main', textUnderlineOffset: 4 }}>{t('See comments')}</MuiLink>
      </div>
    )
  }
  return (
    <Box component="section" aria-label={t('Comments')} sx={{ display: 'flex', flexDirection: 'column', gap: 1, borderRadius: 1, border: 1, borderColor: 'divider', p: 1.5 }}>
      <Typography variant="body2" component="h3" sx={{ fontFamily: (theme: Theme) => theme.typography.title.fontFamily, fontWeight: 600, color: 'text.secondary' }}>{t('Comments, without who wrote them')}</Typography>
      {comments.isPending && <Loading />}
      {comments.isError && <ErrorNote>{errorMessage(comments.error)}</ErrorNote>}
      {comments.data?.length === 0 && <EmptyState>{t('Nobody wrote a comment.')}</EmptyState>}
      {comments.data && comments.data.length > 0 && (
        <List dividers>
          {comments.data.map((comment, index) => (
            <ListItem key={index}><Box sx={{ display: 'flex', gap: 1.5 }}>
              <Typography component="b" variant="title" sx={{ width: 20, flex: 'none' }} aria-label={t('Score {{score}}', { score: comment.score })}>{comment.score}</Typography>
              <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{comment.comment}</Typography>
            </Box></ListItem>
          ))}
        </List>
      )}
    </Box>
  )
}

function NewSurvey({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const open = useOpenSurvey()
  const form = useForm<NewSurveyForm>({ resolver: zodResolver(newSurveySchema), defaultValues: { title: '' } })
  const error = form.formState.errors.title?.message

  const submit = form.handleSubmit(async (values) => {
    const ok = await open.mutateAsync(values).then(() => true, () => false)
    if (ok) onClose()
  })

  return (
    <Card title={t('Open survey')}>
      <Box component="form" onSubmit={submit} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Field label={t('Title')} htmlFor="survey-title" error={error}
          hint={t('For example: December survey. The question is always the same: how satisfied the person is, from 1 to 5.')}>
          <Input id="survey-title" aria-invalid={!!error} {...form.register('title')} />
        </Field>
        {open.isError && <ErrorNote>{errorMessage(open.error)}</ErrorNote>}
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="contained" type="submit" fullWidth={false} disabled={open.isPending}>{t('Open to the building')}</Button>
          <Button variant="outlined" color="inherit" onClick={onClose}>{t('Cancel')}</Button>
        </Box>
      </Box>
    </Card>
  )
}
