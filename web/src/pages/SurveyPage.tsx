import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { useAnswerSurvey, useCloseSurvey, useOpenSurvey, useSurveyComments, useSurveys } from '../api/queries'
import { errorMessage } from '../api/client'
import { Permission, type Survey, type SurveyResult } from '../api/types'
import { useCurrentUser } from '../app/me'
import { Button, Card, Done, ErrorNote, Field, Loading, cx, inputClass } from '../components/ui'
import { fullDate, todayISO } from '../lib/dates'
import { averageLabel, scoreLabel, scores } from '../lib/labels'
import { answerSchema, newSurveySchema, type AnswerForm, type NewSurveyForm } from '../lib/schemas'

const dayOf = (instant: string) => fullDate(todayISO(new Date(instant)))

export function SurveyPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const team = me.can(Permission.ServiceWrite)
  const [opening, setOpening] = useState(false)
  const surveys = useSurveys()
  const open = surveys.data?.find((s) => s.closedAt === null)
  const closed = surveys.data?.filter((s) => s.closedAt !== null) ?? []

  return (
    <div className="flex max-w-[820px] flex-col gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[32px] leading-tight">{t('Satisfaction survey')}</h1>
          <p className="text-muted">{t('What the residents think of the management of the building. The result of each survey is open to everyone.')}</p>
        </div>
        {team && surveys.data && !open && !opening && <Button onClick={() => setOpening(true)}>{t('Open survey')}</Button>}
      </header>

      {opening && <NewSurvey onClose={() => setOpening(false)} />}

      {surveys.isPending && <Loading />}
      {surveys.isError && <ErrorNote>{errorMessage(surveys.error)}</ErrorNote>}
      {surveys.data?.length === 0 && <p className="text-muted">{t('No survey has been opened yet.')}</p>}
      {surveys.data && surveys.data.length > 0 && !open && !team && <p className="text-muted">{t('There is no open survey at the moment.')}</p>}
      {open && (team ? <OpenForTeam survey={open} /> : <AnswerCard survey={open} />)}
      {closed.map((survey) => <ClosedCard key={survey.id} survey={survey} team={team} />)}
    </div>
  )
}

function AnswerCard({ survey }: { survey: Survey }) {
  const { t } = useTranslation()
  const answer = useAnswerSurvey()
  const [score, setScore] = useState<number | null>(survey.myScore)
  const [missing, setMissing] = useState(false)
  const form = useForm<AnswerForm>({ resolver: zodResolver(answerSchema), defaultValues: { comment: survey.myComment ?? '' } })
  const error = form.formState.errors.comment?.message

  const send = form.handleSubmit(({ comment }) => {
    if (score !== null) answer.mutate({ id: survey.id, score, comment })
  })

  function submit(event: React.FormEvent) {
    setMissing(score === null)
    void send(event)
  }

  return (
    <Card title={survey.title}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 font-semibold">{t('How satisfied are you with the management of the building?')}</legend>
          <div className="flex flex-col gap-2 sm:flex-row">
            {scores.map((value) => (
              <label key={value}
                className={cx('flex flex-1 cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent sm:flex-col sm:gap-0.5 sm:text-center',
                  score === value ? 'border-accent bg-accent-soft' : 'border-line hover:border-accent')}>
                <input type="radio" name="score" value={value} checked={score === value} className="sr-only"
                  onChange={() => { setScore(value); setMissing(false) }} />
                <b className="font-display text-[22px] leading-none">{value}</b>
                <span className="text-[13.5px] text-muted">{scoreLabel(value)}</span>
              </label>
            ))}
          </div>
          {missing && <p className="text-[13.5px] font-semibold text-danger">{t('Choose a score.')}</p>}
        </fieldset>
        <Field label={t('Comment (optional)')} htmlFor="survey-comment" error={error}
          hint={t('The management team reads the comments without seeing who wrote them.')}>
          <textarea id="survey-comment" rows={3} className={inputClass} aria-invalid={!!error} {...form.register('comment')} />
        </Field>
        {answer.isError && <ErrorNote>{errorMessage(answer.error)}</ErrorNote>}
        {answer.isSuccess && <Done>{t('Answer recorded. Thank you.')}</Done>}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={answer.isPending}>{survey.myScore === null ? t('Send answer') : t('Change answer')}</Button>
          <span className="text-[13.5px] text-muted">
            {survey.myScore === null
              ? t('You can change your answer while the survey is open.')
              : t('You answered {{score}}. You can change it while the survey is open.', { score: survey.myScore })}
          </span>
        </div>
      </form>
    </Card>
  )
}

function OpenForTeam({ survey }: { survey: Survey }) {
  const { t } = useTranslation()
  const close = useCloseSurvey()
  const [confirming, setConfirming] = useState(false)

  return (
    <Card title={survey.title}>
      <div className="flex flex-col gap-3">
        <p className="text-muted">{t('Open since {{date}}. Residents see the result only after the survey is closed.', { date: dayOf(survey.openedAt) })}</p>
        {survey.result && <Result answers={survey.answers} result={survey.result} />}
        <Comments survey={survey} />
        {close.isError && <ErrorNote>{errorMessage(close.error)}</ErrorNote>}
        {!confirming && <div><Button variant="ghost" onClick={() => setConfirming(true)}>{t('Close survey')}</Button></div>}
        {confirming && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[14px] text-muted">{t('It stops taking answers and the result is shown to the whole building.')}</span>
            <Button variant="danger" disabled={close.isPending} onClick={() => close.mutate(survey.id)}>{t('Close now')}</Button>
            <Button variant="ghost" onClick={() => setConfirming(false)}>{t('Keep it open')}</Button>
          </div>
        )}
      </div>
    </Card>
  )
}

function ClosedCard({ survey, team }: { survey: Survey; team: boolean }) {
  const { t } = useTranslation()
  return (
    <Card title={survey.title}>
      <div className="flex flex-col gap-3">
        <p className="text-[13.5px] text-muted">{t('From {{start}} to {{end}}', { start: dayOf(survey.openedAt), end: dayOf(survey.closedAt!) })}</p>
        {survey.result && <Result answers={survey.answers} result={survey.result} />}
        {survey.myScore !== null && <p className="text-[14px] text-muted">{t('Your answer: {{score}}.', { score: survey.myScore })}</p>}
        {team && <Comments survey={survey} />}
      </div>
    </Card>
  )
}

/** The result of a survey: the average, the satisfied share and how many answers each score got. */
export function Result({ answers, result }: { answers: number; result: SurveyResult }) {
  const { t } = useTranslation()
  if (answers === 0) return <p className="text-muted">{t('Nobody answered.')}</p>
  const most = Math.max(...result.counts)

  return (
    <div className="flex flex-col gap-3">
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <b className="font-display text-[40px] font-bold leading-none">{averageLabel(result)}</b>
        <span className="text-muted">{t('out of 5, with {{count}} answers', { count: answers })}</span>
      </p>
      <p>{t('{{percent}}% satisfied (score 4 or 5).', { percent: result.satisfiedPercent })}</p>
      <table className="w-full max-w-[460px] border-separate border-spacing-y-1 text-[14px]">
        <caption className="sr-only">{t('Answers per score')}</caption>
        <tbody>
          {[...scores].reverse().map((score) => {
            const count = result.counts[score - 1] ?? 0
            return (
              <tr key={score}>
                <th scope="row" className="w-[9.5rem] whitespace-nowrap pr-3 text-left font-normal text-muted">{score} · {scoreLabel(score)}</th>
                <td className="w-full">
                  <span className="block h-2.5 rounded-r-[4px] bg-accent" style={{ width: `${most === 0 ? 0 : (count / most) * 100}%`, minWidth: count > 0 ? 4 : 0 }} />
                </td>
                <td className="pl-3 text-right font-semibold tabular-nums">{count}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function Comments({ survey }: { survey: Survey }) {
  const { t } = useTranslation()
  const [shown, setShown] = useState(false)
  const comments = useSurveyComments(survey.id, shown)

  if (survey.answers === 0) return null
  if (!shown) {
    return <div><button type="button" onClick={() => setShown(true)} className="text-[14px] font-semibold text-accent underline underline-offset-4">{t('See comments')}</button></div>
  }
  return (
    <section aria-label={t('Comments')} className="flex flex-col gap-2 rounded-lg border border-line p-3">
      <h3 className="text-[14px] font-semibold text-muted">{t('Comments, without who wrote them')}</h3>
      {comments.isPending && <Loading />}
      {comments.isError && <ErrorNote>{errorMessage(comments.error)}</ErrorNote>}
      {comments.data?.length === 0 && <p className="text-muted">{t('Nobody wrote a comment.')}</p>}
      {comments.data && comments.data.length > 0 && (
        <ul className="flex flex-col divide-y divide-line">
          {comments.data.map((comment, index) => (
            <li key={index} className="flex gap-3 py-2 first:pt-0 last:pb-0">
              <b className="w-5 flex-none font-display text-[17px]" aria-label={t('Score {{score}}', { score: comment.score })}>{comment.score}</b>
              <p className="whitespace-pre-wrap break-words">{comment.comment}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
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
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field label={t('Title')} htmlFor="survey-title" error={error}
          hint={t('For example: December survey. The question is always the same: how satisfied the person is, from 1 to 5.')}>
          <input id="survey-title" className={inputClass} aria-invalid={!!error} {...form.register('title')} />
        </Field>
        {open.isError && <ErrorNote>{errorMessage(open.error)}</ErrorNote>}
        <div className="flex gap-2">
          <Button type="submit" disabled={open.isPending}>{t('Open to the building')}</Button>
          <Button variant="ghost" onClick={onClose}>{t('Cancel')}</Button>
        </div>
      </form>
    </Card>
  )
}
