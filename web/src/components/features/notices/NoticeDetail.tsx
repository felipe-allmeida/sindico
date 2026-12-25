import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import type { Notice } from '../../../api/types'
import { whenLabel } from '../../../lib/dates'
import { FileLink } from '../files/FileLink'
import { NoticePanel } from './NoticePanel'
import { ReachSummary } from './ReachSummary'
import { reachDone } from './reachLines'

type NoticeDetailProps = {
  notice: Notice
}

/** A notice open beside the list: when it went out, its title, text and files and, at its side, who received it and who sent it. */
export function NoticeDetail({ notice }: NoticeDetailProps): ReactElement {
  const { t } = useTranslation()
  const reach = notice.delivery ? reachDone(notice.delivery) : null

  return (
    <NoticePanel asideLabel={t('Delivery')} aside={
      <>
        {reach
          ? <ReachSummary title={t('Who received')} {...reach} />
          : <Box component="section" aria-label={t('Who received')}>
              <Typography variant="body2" component="h3" sx={{ fontWeight: 600, mb: 1 }}>{t('Who received')}</Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('The sending has not finished.')}</Typography>
            </Box>}
        {notice.publishedBy && (
          <Box component="section">
            <Typography variant="body2" component="h3" sx={{ fontWeight: 600, mb: 0.5 }}>{t('Sent by')}</Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>{notice.publishedBy}</Typography>
          </Box>
        )}
      </>
    }>
      <Typography variant="caption" component="p" sx={{ color: 'text.secondary', '&::first-letter': { textTransform: 'uppercase' } }}>
        <time dateTime={notice.publishedAt}>{whenLabel(notice.publishedAt)}</time>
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
    </NoticePanel>
  )
}
