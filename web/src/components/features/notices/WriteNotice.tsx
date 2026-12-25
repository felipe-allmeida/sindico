import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { useEditNotice, useNoticeReach, usePublishNotice } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { Notice } from '../../../api/types'
import { shortDate, todayISO } from '../../../lib/dates'
import { visuallyHidden } from '../../../theme/theme'
import { Button } from '../../design-system/button/Button'
import { Confirm } from '../../design-system/confirm/Confirm'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'
import { RadioGroup } from '../../design-system/radio-group/RadioGroup'
import { Textarea } from '../../design-system/textarea/Textarea'
import { acceptedFiles } from '../files/FileField'
import { newNoticeSchema, type NewNoticeForm } from '../../../lib/schemas'
import { EmailOff } from './EmailOff'
import { MessagePreview } from './MessagePreview'
import { NoticePanel } from './NoticePanel'
import { ReachSummary } from './ReachSummary'
import { noticeDraft, type NoticeDraft } from './noticeDraft'
import { lastScheduleDay, nextDay, scheduleError, scheduleParts } from './noticeSchedule'
import { reachAhead } from './reachLines'

/** The most files one notice takes, the same limit the API applies. */
const maxFiles = 5

/** The time a notice is first offered for: the morning of the next day. */
const firstTime = '09:00'

type WriteNoticeProps = {
  condoName: string
  /** The notice waiting for its time that is being changed. Left out, a new notice is written. */
  editing?: Notice
  onClose: () => void
  /** Called with the notice the API created or changed. */
  onSent: (notice: Notice) => void
}

/** What the form starts with: the notice being changed, or what was being written before. */
function startOf(editing: Notice | undefined): NoticeDraft {
  if (!editing) return noticeDraft.read()
  const at = editing.scheduledFor ? scheduleParts(editing.scheduledFor) : { day: '', time: '' }
  return { title: editing.title, body: editing.body, files: [], when: 'later', ...at }
}

/**
 * The form that writes a notice, or changes one that waits for its time. At its side, the message as it arrives on
 * WhatsApp, redrawn as the person types, and how many people it goes to. Nothing is sent or scheduled before the
 * person reads the confirmation and says yes.
 */
export function WriteNotice({ condoName, editing, onClose, onSent }: WriteNoticeProps): ReactElement {
  const { t } = useTranslation()
  const publish = usePublishNotice()
  const edit = useEditNotice()
  const saving = editing ? edit : publish
  const reach = useNoticeReach()
  const [start] = useState(() => startOf(editing))
  const [files, setFiles] = useState<File[]>(start.files)
  const [kept, setKept] = useState(editing?.attachments ?? [])
  const [when, setWhen] = useState(start.when)
  const [day, setDay] = useState(start.day)
  const [time, setTime] = useState(start.time)
  const [timeError, setTimeError] = useState<string>()
  const [asking, setAsking] = useState(false)
  const chooser = useRef<HTMLInputElement>(null)
  // A second touch on the button, before the first answer comes, sends nothing.
  const sending = useRef(false)
  const tooMany = kept.length + files.length > maxFiles
  const later = when === 'later'
  const form = useForm<NewNoticeForm>({ resolver: zodResolver(newNoticeSchema), defaultValues: { title: start.title, body: start.body } })
  const errors = form.formState.errors
  const [title, body] = useWatch({ control: form.control, name: ['title', 'body'] })

  // What is written stays for as long as the page is open, whether or not the form is. A notice being changed is not
  // kept: it is read again from the list.
  useEffect(() => { if (!editing) noticeDraft.keep({ title, body, files, when, day, time }) }, [editing, title, body, files, when, day, time])

  const choose = (value: string) => {
    setTimeError(undefined)
    if (value !== 'later') return setWhen('now')
    setWhen('later')
    if (!day) setDay(nextDay(todayISO()))
    if (!time) setTime(firstTime)
  }

  const review = form.handleSubmit(() => {
    const late = later ? scheduleError(day, time) : undefined
    setTimeError(late)
    if (!tooMany && !late) setAsking(true)
  })

  const send = form.handleSubmit(async (values) => {
    if (sending.current || tooMany) return
    sending.current = true
    setAsking(false)
    const text = { ...values, ...(later ? { day, time } : {}), files }
    try {
      const notice = editing
        ? await edit.mutateAsync({ ...text, id: editing.id, keep: kept.map((file) => file.id) })
        : await publish.mutateAsync(text)
      if (!editing) noticeDraft.clear()
      onSent(notice)
    } catch {
      // The error of the sending shows under the form.
    } finally {
      sending.current = false
    }
  })

  const ahead = reach.data ? reachAhead(reach.data) : null
  const at = { date: day && shortDate(day), time }
  const question = later
    ? reach.data
      ? t('It goes to {{count}} people on WhatsApp on {{date}} at {{time}}. Until then, it can be edited or cancelled.', { count: reach.data.byPhone, ...at })
      : t('It goes to the building on {{date}} at {{time}}. Until then, it can be edited or cancelled.', at)
    : reach.data
      ? t('It goes now to {{count}} people on WhatsApp, and it cannot be edited afterwards.', { count: reach.data.byPhone })
      : t('It goes now to the building, and it cannot be edited afterwards.')
  const yes = later ? t('Schedule notice') : t('Send notice')

  return (
    <NoticePanel asideLabel={t('Preview and reach')} aside={
      <>
        <Box component="section" aria-label={t('How it arrives on WhatsApp')}>
          <Typography variant="body2" component="h3" sx={{ fontWeight: 600, mb: 1 }}>{t('How it arrives on WhatsApp')}</Typography>
          <MessagePreview condoName={condoName} title={title} body={body} files={[...kept.map((file) => file.fileName), ...files.map((file) => file.name)]} />
          <Typography variant="caption" component="p" sx={{ color: 'text.secondary', mt: 1 }}>
            {t('Who did not write to the number in the last 24 hours gets a message with the title only, and the notice when they write.')}
            {reach.data?.emailOn && ` ${t('The whole notice also goes to them by e-mail.')}`}
          </Typography>
        </Box>
        {ahead && <ReachSummary title={t('Who receives')} {...ahead} />}
        {reach.data?.emailOn === false && <EmailOff />}
        {ahead && later && (
          <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>{t('Who receives is counted again when the notice goes out.')}</Typography>
        )}
        {reach.isError && <ErrorNote>{errorMessage(reach.error)}</ErrorNote>}
      </>
    }>
      <Typography variant="heading" component="h2">{editing ? t('Edit notice') : t('Write notice')}</Typography>
      <Stack component="form" onSubmit={review} noValidate sx={{ gap: 2 }}>
        <Field label={t('Title')} htmlFor="notice-title" error={errors.title?.message}>
          <Input id="notice-title" readOnly={asking} aria-invalid={!!errors.title} {...form.register('title')} />
        </Field>
        <Field label={t('Notice')} htmlFor="notice-body" error={errors.body?.message}
          hint={t('Up to 700 characters fit in the message. Past that, the message takes the beginning and says the rest is on the panel.')}>
          <Textarea id="notice-body" rows={7} readOnly={asking} aria-invalid={!!errors.body} {...form.register('body')} />
        </Field>
        <Field label={t('Files (optional)')} htmlFor="notice-files" error={tooMany ? t('A notice takes at most 5 files.') : undefined}
          hint={t('Photos or PDF, up to 5. The first goes in the message; the others stay on the panel.')}>
          <Stack sx={{ gap: 1, minWidth: 0 }}>
            {kept.length > 0 && (
              <Box component="ul" aria-label={t('Files the notice already has')} sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                {kept.map((file) => (
                  <Box component="li" key={file.id} sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 1, minWidth: 0 }}>
                    <Typography variant="body2" sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>{file.fileName}</Typography>
                    <Button variant="text" size="small" disabled={asking} aria-label={t('Remove {{name}}', { name: file.fileName })}
                      onClick={() => setKept(kept.filter((one) => one.id !== file.id))}>{t('Remove')}</Button>
                  </Box>
                ))}
              </Box>
            )}
            <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
              <Box component="input" ref={chooser} id="notice-files" type="file" multiple accept={acceptedFiles} disabled={asking}
                onChange={(e: ChangeEvent<HTMLInputElement>) => setFiles([...(e.target.files ?? [])])} sx={visuallyHidden} />
              <Button variant="outlined" disabled={asking} onClick={() => chooser.current?.click()}>{t('Choose files')}</Button>
              <Typography variant="body2" sx={{ color: 'text.secondary', minWidth: 0, overflowWrap: 'anywhere' }}>
                {files.length > 0 ? files.map((file) => file.name).join(', ') : t('No file')}
              </Typography>
            </Box>
          </Stack>
        </Field>
        <RadioGroup label={t('When to send')} name="notice-when" row value={when} disabled={asking} onChange={(_, value) => choose(value)}
          options={[{ value: 'now', label: t('Now') }, { value: 'later', label: t('On another date') }]} />
        {later && (
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' }, gap: 2 }}>
            <Field label={t('Day')} htmlFor="notice-day" error={timeError} hint={t('Up to one year ahead.')}>
              <Input id="notice-day" type="date" min={todayISO()} max={lastScheduleDay()} value={day} readOnly={asking} aria-invalid={!!timeError}
                onChange={(e) => { setDay(e.target.value); setTimeError(undefined) }} />
            </Field>
            <Field label={t('Time')} htmlFor="notice-time" hint={t('Brasilia time.')}>
              <Input id="notice-time" type="time" value={time} readOnly={asking} aria-invalid={!!timeError}
                onChange={(e) => { setTime(e.target.value); setTimeError(undefined) }} />
            </Field>
          </Box>
        )}
        {saving.isError && <ErrorNote>{errorMessage(saving.error)}</ErrorNote>}
        {asking
          ? <Confirm asking as="primary" name={later ? t('Confirm the scheduling') : t('Confirm the sending')} label={yes} question={question} yes={yes}
              onConfirm={() => void send()} onBack={() => setAsking(false)} />
          : (
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              <Button variant="contained" type="submit" fullWidth={false} disabled={saving.isPending}>
                {later ? t('Review and schedule') : t('Review and send')}
              </Button>
              <Button variant="outlined" color="inherit" onClick={onClose}>{t('Cancel')}</Button>
            </Box>
          )}
      </Stack>
    </NoticePanel>
  )
}
