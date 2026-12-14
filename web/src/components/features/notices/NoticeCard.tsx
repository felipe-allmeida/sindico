import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import type { Notice, NoticeDelivery } from '../../../api/types'
import { Card } from '../../design-system/card/Card'
import { FileLink } from '../files/FileLink'
import { whenLabel } from '../../../lib/dates'

type NoticeCardProps = {
  notice: Notice
  writes: boolean
}

export function NoticeCard({ notice, writes }: NoticeCardProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Card>
      <Stack component="article" sx={{ gap: 1 }}>
        <Typography variant="title" component="h2" sx={{ lineHeight: 1.375 }}>{notice.title}</Typography>
        <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>{t('Published {{when}}', { when: whenLabel(notice.publishedAt) })}</Typography>
        <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{notice.body}</Typography>
        {!!notice.attachments?.length && (
          <Box component="ul" aria-label={t('Files of the notice')} sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
            {notice.attachments.map((file) => (
              <li key={file.id}><FileLink path={`/building/notices/${notice.id}/attachments/${file.id}/file`}>{file.fileName}</FileLink></li>
            ))}
          </Box>
        )}
        {writes && notice.delivery && <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>{deliveryLabel(notice.delivery, t)}</Typography>}
      </Stack>
    </Card>
  )
}

/** How the sending by WhatsApp went, in one line. Parts with nobody are left out. */
function deliveryLabel(delivery: NoticeDelivery, t: TFunction): string {
  const parts = [
    t('WhatsApp: {{count}} received', { count: delivery.sent }),
    delivery.waiting > 0 ? t('{{count}} receive when they next write', { count: delivery.waiting }) : '',
    delivery.failed > 0 ? t('{{count}} failed', { count: delivery.failed }) : '',
    delivery.noPhone > 0 ? t('{{count}} without a phone', { count: delivery.noPhone }) : '',
  ]
  return parts.filter(Boolean).join(' · ')
}
