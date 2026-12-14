import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import type { Notice, NoticeDelivery } from '../../../api/types'
import { Card } from '../../design-system/card/Card'
import { StatusTag } from '../../design-system/status-tag/StatusTag'
import { FileLink } from '../files/FileLink'
import { whenLabel } from '../../../lib/dates'

type NoticeCardProps = {
  notice: Notice
  writes: boolean
}

/** A notice: its title, its text and files, when it went out and, to the team, how the sending by WhatsApp went. */
export function NoticeCard({ notice, writes }: NoticeCardProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Card title={notice.title} headingLevel="h3">
      <Stack component="article" sx={{ gap: 1 }}>
        <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{notice.body}</Typography>
        {!!notice.attachments?.length && (
          <Box component="ul" aria-label={t('Files of the notice')} sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
            {notice.attachments.map((file) => (
              <li key={file.id}><FileLink path={`/building/notices/${notice.id}/attachments/${file.id}/file`}>{file.fileName}</FileLink></li>
            ))}
          </Box>
        )}
        <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>{t('Published {{when}}', { when: whenLabel(notice.publishedAt) })}</Typography>
        {writes && notice.delivery && <Delivery delivery={notice.delivery} />}
      </Stack>
    </Card>
  )
}

/**
 * How the sending by WhatsApp went, in one line, with the failures marked. The API knows who the notice was sent to,
 * not who read it, so the line never says read.
 */
function Delivery({ delivery }: { delivery: NoticeDelivery }): ReactElement {
  const { t } = useTranslation()
  const others = [
    delivery.waiting > 0 ? t('{{count}} receive when they next write', { count: delivery.waiting }) : '',
    delivery.noPhone > 0 ? t('{{count}} without a phone', { count: delivery.noPhone }) : '',
  ].filter(Boolean)

  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 1, rowGap: 0.5, typography: 'caption', color: 'text.secondary' }}>
      <span>{[t('Sent on WhatsApp to {{count}} people', { count: delivery.sent }), ...others].join(' · ')}</span>
      {delivery.failed > 0 && <StatusTag tone="bad">{t('{{count}} failed', { count: delivery.failed })}</StatusTag>}
    </Box>
  )
}
