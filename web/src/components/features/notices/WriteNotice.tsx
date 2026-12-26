import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { useNoticeReach, usePublishNotice } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { Notice } from '../../../api/types'
import { visuallyHidden } from '../../../theme/theme'
import { Button } from '../../design-system/button/Button'
import { Confirm } from '../../design-system/confirm/Confirm'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'
import { Textarea } from '../../design-system/textarea/Textarea'
import { acceptedFiles } from '../files/FileField'
import { newNoticeSchema, type NewNoticeForm } from '../../../lib/schemas'
import { MessagePreview } from './MessagePreview'
import { NoticePanel } from './NoticePanel'
import { ReachSummary } from './ReachSummary'
import { noticeDraft } from './noticeDraft'
import { reachAhead } from './reachLines'

/** The most files one notice takes, the same limit the API applies. */
const maxFiles = 5

type WriteNoticeProps = {
  condoName: string
  onClose: () => void
  /** Called with the notice the API created. */
  onSent: (notice: Notice) => void
}

/**
 * The form that writes a notice. At its side, the message as it arrives on WhatsApp, redrawn as the person types, and
 * how many people it goes to. Nothing is sent before the person reads the confirmation and says yes.
 */
export function WriteNotice({ condoName, onClose, onSent }: WriteNoticeProps): ReactElement {
  const { t } = useTranslation()
  const publish = usePublishNotice()
  const reach = useNoticeReach()
  const draft = noticeDraft.read()
  const [files, setFiles] = useState<File[]>(draft.files)
  const [asking, setAsking] = useState(false)
  const chooser = useRef<HTMLInputElement>(null)
  // A second touch on the button, before the first answer comes, sends nothing.
  const sending = useRef(false)
  const tooMany = files.length > maxFiles
  const form = useForm<NewNoticeForm>({ resolver: zodResolver(newNoticeSchema), defaultValues: { title: draft.title, body: draft.body } })
  const errors = form.formState.errors
  const [title, body] = useWatch({ control: form.control, name: ['title', 'body'] })

  // What is written stays for as long as the page is open, whether or not the form is.
  useEffect(() => { noticeDraft.keep({ title, body, files }) }, [title, body, files])

  const review = form.handleSubmit(() => { if (!tooMany) setAsking(true) })

  const send = form.handleSubmit(async (values) => {
    if (sending.current || tooMany) return
    sending.current = true
    setAsking(false)
    try {
      const notice = await publish.mutateAsync({ ...values, files })
      noticeDraft.clear()
      onSent(notice)
    } catch {
      // The error of the sending shows under the form.
    } finally {
      sending.current = false
    }
  })

  const ahead = reach.data ? reachAhead(reach.data) : null
  const question = reach.data
    ? t('It goes now to {{count}} people on WhatsApp, and it cannot be edited afterwards.', { count: reach.data.byPhone })
    : t('It goes now to the building, and it cannot be edited afterwards.')

  return (
    <NoticePanel asideLabel={t('Preview and reach')} aside={
      <>
        <Box component="section" aria-label={t('How it arrives on WhatsApp')}>
          <Typography variant="body2" component="h3" sx={{ fontWeight: 600, mb: 1 }}>{t('How it arrives on WhatsApp')}</Typography>
          <MessagePreview condoName={condoName} title={title} body={body} files={files.map((file) => file.name)} />
          <Typography variant="caption" component="p" sx={{ color: 'text.secondary', mt: 1 }}>
            {t('Who did not write to the number in the last 24 hours gets a message with the title only, and the notice when they write.')}
          </Typography>
        </Box>
        {ahead && <ReachSummary title={t('Who receives')} {...ahead} />}
        {reach.isError && <ErrorNote>{errorMessage(reach.error)}</ErrorNote>}
      </>
    }>
      <Typography variant="heading" component="h2">{t('Write notice')}</Typography>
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
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
            <Box component="input" ref={chooser} id="notice-files" type="file" multiple accept={acceptedFiles} disabled={asking}
              onChange={(e: ChangeEvent<HTMLInputElement>) => setFiles([...(e.target.files ?? [])])} sx={visuallyHidden} />
            <Button variant="outlined" disabled={asking} onClick={() => chooser.current?.click()}>{t('Choose files')}</Button>
            <Typography variant="body2" sx={{ color: 'text.secondary', minWidth: 0, overflowWrap: 'anywhere' }}>
              {files.length > 0 ? files.map((file) => file.name).join(', ') : t('No file')}
            </Typography>
          </Box>
        </Field>
        {publish.isError && <ErrorNote>{errorMessage(publish.error)}</ErrorNote>}
        {asking
          ? <Confirm asking as="primary" name={t('Confirm the sending')} label={t('Send notice')} question={question} yes={t('Send notice')}
              onConfirm={() => void send()} onBack={() => setAsking(false)} />
          : (
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              <Button variant="contained" type="submit" fullWidth={false} disabled={publish.isPending}>{t('Review and send')}</Button>
              <Button variant="outlined" color="inherit" onClick={onClose}>{t('Cancel')}</Button>
            </Box>
          )}
      </Stack>
    </NoticePanel>
  )
}
