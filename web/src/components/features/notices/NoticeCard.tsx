import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import type { Notice } from '../../../api/types'
import { Card } from '../../design-system/card/Card'
import { FileLink } from '../files/FileLink'
import { noticeTime } from './noticeGroups'

type NoticeCardProps = {
  notice: Notice
}

/** A notice as a resident reads it: its title over a line, its text and files, then one small line with when it went out. */
export function NoticeCard({ notice }: NoticeCardProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Card title={notice.title} headingLevel="h3" divider>
      <Stack component="article" sx={{ gap: 1 }}>
        <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{notice.body}</Typography>
        {!!notice.attachments?.length && (
          <Box component="ul" aria-label={t('Files of the notice')} sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
            {notice.attachments.map((file) => (
              <li key={file.id}><FileLink path={`/building/notices/${notice.id}/attachments/${file.id}/file`}>{file.fileName}</FileLink></li>
            ))}
          </Box>
        )}
        <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>
          <time dateTime={notice.publishedAt}>{noticeTime(notice.publishedAt)}</time>
        </Typography>
      </Stack>
    </Card>
  )
}
