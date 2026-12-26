import { useState, type ReactElement } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import { useCancelNotice, useNoticeReach, useSendNoticeNow } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { Notice } from '../../../api/types'
import { whenLabel } from '../../../lib/dates'
import { Button } from '../../design-system/button/Button'
import { Confirm } from '../../design-system/confirm/Confirm'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { FileLink } from '../files/FileLink'
import { EmailOff } from './EmailOff'
import { NoticePanel } from './NoticePanel'
import { ReachSummary } from './ReachSummary'
import { reachAhead, reachDone } from './reachLines'

type NoticeDetailProps = {
  notice: Notice
  /** Called after the sending of a notice that waited was cancelled, when the notice no longer exists. */
  onCancelled?: () => void
}

/** Whether a notice still waits for the time chosen for it. Until then only the team sees it, and it can be changed. */
export const isWaiting = (notice: Notice): boolean => notice.sent === false

const sectionTitle = { fontWeight: 600, mb: 0.5 } as const

/** Who published a notice, under the name the moment asks for. */
function By({ title, name }: { title: string; name: string }): ReactElement {
  return (
    <Box component="section">
      <Typography variant="body2" component="h3" sx={sectionTitle}>{title}</Typography>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>{name}</Typography>
    </Box>
  )
}

/** Beside a notice that went out: who received it and who sent it. */
function SentAside({ notice }: { notice: Notice }): ReactElement {
  const { t } = useTranslation()
  const reach = notice.delivery ? reachDone(notice.delivery) : null
  return (
    <>
      {reach
        ? <ReachSummary title={t('Who received')} {...reach} />
        : <Box component="section" aria-label={t('Who received')}>
            <Typography variant="body2" component="h3" sx={{ fontWeight: 600, mb: 1 }}>{t('Who received')}</Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('The sending has not finished.')}</Typography>
          </Box>}
      {notice.publishedBy && <By title={t('Sent by')} name={notice.publishedBy} />}
    </>
  )
}

/** Beside a notice that waits: who would receive it today and who scheduled it. */
function WaitingAside({ notice }: { notice: Notice }): ReactElement {
  const { t } = useTranslation()
  const reach = useNoticeReach()
  return (
    <>
      {reach.data && <ReachSummary title={t('Who receives')} {...reachAhead(reach.data)} />}
      {reach.data?.emailOn === false && <EmailOff />}
      {reach.data && (
        <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>{t('Who receives is counted again when the notice goes out.')}</Typography>
      )}
      {reach.isError && <ErrorNote>{errorMessage(reach.error)}</ErrorNote>}
      {notice.publishedBy && <By title={t('Scheduled by')} name={notice.publishedBy} />}
    </>
  )
}

/** What the team does with a notice that waits: change it, send it at once, or cancel it. The last two ask first. */
function WaitingActions({ notice, onCancelled }: NoticeDetailProps): ReactElement {
  const { t } = useTranslation()
  const reach = useNoticeReach()
  const sendNow = useSendNoticeNow()
  const cancel = useCancelNotice()
  const [asking, setAsking] = useState<'send' | 'cancel'>()
  const busy = sendNow.isPending || cancel.isPending
  const back = () => setAsking(undefined)
  const question = reach.data
    ? t('It goes now to {{count}} people on WhatsApp, and it cannot be edited afterwards.', { count: reach.data.byPhone })
    : t('It goes now to the building, and it cannot be edited afterwards.')

  // One question at a time takes the place of the three buttons, so the yes is never beside another action.
  return (
    <Stack sx={{ gap: 1 }}>
      {!asking && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
          <Button variant="contained" to={`/notices?edit=${notice.id}`}>{t('Edit')}</Button>
          <Button variant="outlined" color="inherit" disabled={busy} onClick={() => setAsking('send')}>{t('Send now')}</Button>
          <Button variant="outlined" color="error" disabled={busy} onClick={() => setAsking('cancel')}>{t('Cancel the sending')}</Button>
        </Box>
      )}
      <Confirm asking={asking === 'send'} as="primary" name={t('Confirm the sending')} label={t('Send now')} question={question} yes={t('Send now')}
        onConfirm={() => { back(); sendNow.mutate(notice.id) }} onBack={back} />
      <Confirm asking={asking === 'cancel'} as="danger" name={t('Confirm the cancelling')} label={t('Cancel the sending')}
        question={t('The notice is deleted and nobody receives it.')} yes={t('Cancel the sending')}
        onConfirm={() => { back(); cancel.mutate(notice.id, { onSuccess: onCancelled }) }} onBack={back} />
      {sendNow.isError && <ErrorNote>{errorMessage(sendNow.error)}</ErrorNote>}
      {cancel.isError && <ErrorNote>{errorMessage(cancel.error)}</ErrorNote>}
    </Stack>
  )
}

/**
 * A notice open beside the list: when it went out, its title, text and files and, at its side, who received it and who
 * sent it. One that still waits says when it goes out and can be edited, sent at once or cancelled.
 */
export function NoticeDetail({ notice, onCancelled }: NoticeDetailProps): ReactElement {
  const { t } = useTranslation()
  const waiting = isWaiting(notice)
  const at = (waiting && notice.scheduledFor) || notice.publishedAt

  return (
    <NoticePanel asideLabel={waiting ? t('Reach') : t('Delivery')} aside={waiting ? <WaitingAside notice={notice} /> : <SentAside notice={notice} />}>
      <Typography variant="caption" component="p" sx={{ color: 'text.secondary', '&::first-letter': { textTransform: 'uppercase' } }}>
        {waiting && `${t('Scheduled for')} `}<time dateTime={at}>{whenLabel(at)}</time>
      </Typography>
      <Typography variant="heading" component="h2" sx={{ overflowWrap: 'anywhere' }}>{notice.title}</Typography>
      <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{notice.body}</Typography>
      {!!notice.attachments?.length && (
        <Box component="ul" aria-label={t('Files of the notice')} sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
          {notice.attachments.map((file) => (
            <li key={file.id}><FileLink path={`/building/notices/${notice.id}/attachments/${file.id}/file`}>{file.fileName}</FileLink></li>
          ))}
        </Box>
      )}
      {waiting && <WaitingActions notice={notice} onCancelled={onCancelled} />}
    </NoticePanel>
  )
}
