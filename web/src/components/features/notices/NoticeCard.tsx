import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import type { Notice, NoticeDelivery } from '../../../api/types'
import { Card } from '../../design-system/card/Card'
import { StatusTag } from '../../design-system/status-tag/StatusTag'
import { FileLink } from '../files/FileLink'
import { noticeTime } from './noticeGroups'

type NoticeCardProps = {
  notice: Notice
  writes: boolean
}

/**
 * A notice: its title over a line, its text and files, then one small line with when it went out and, to the team,
 * how the sending by WhatsApp went.
 */
export function NoticeCard({ notice, writes }: NoticeCardProps): ReactElement {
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
          {writes && notice.delivery && <Delivery delivery={notice.delivery} />}
        </Typography>
      </Stack>
    </Card>
  )
}

/**
 * How the sending by WhatsApp went, after the time, with the failures marked. The API knows who the notice was sent
 * to, not who read it, so the line never says read.
 */
function Delivery({ delivery }: { delivery: NoticeDelivery }): ReactElement {
  const { t } = useTranslation()
  const parts = [
    t('sent to {{count}} people on WhatsApp', { count: delivery.sent }),
    delivery.waiting > 0 ? t('{{count}} receive when they next write', { count: delivery.waiting }) : '',
    delivery.noPhone > 0 ? t('{{count}} without a phone', { count: delivery.noPhone }) : '',
  ].filter(Boolean)

  return (
    <>
      {' · '}<span>{parts.join(' · ')}</span>
      {delivery.failed > 0 && <>{' '}<StatusTag tone="bad">{t('{{count}} failed', { count: delivery.failed })}</StatusTag></>}
    </>
  )
}
