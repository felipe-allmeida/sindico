import type { Notice } from '../../../api/types'
import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import { Card } from '../../design-system/card/Card'
import { List } from '../../design-system/list/List'
import { whenLabel } from '../../../lib/dates'
import { twoLines } from './home'

type NoticesCardProps = {
  notices: Notice[]
}

export function NoticesCard({ notices }: NoticesCardProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Card title={t('Notices')} action={{ label: t('See all notices'), to: '/notices' }}>
      <List dividers>
        {notices.slice(0, 3).map((notice) => (
          <Box component="li" key={notice.id} sx={{ py: 1.25, '&:first-of-type': { pt: 0 }, '&:last-of-type': { pb: 0 } }}>
            <Box component="b" sx={{ fontWeight: 600 }}>{notice.title}</Box>{' '}
            <Typography component="span" variant="caption" sx={{ color: 'text.secondary' }}>{whenLabel(notice.publishedAt)}</Typography>
            <Typography sx={{ ...twoLines, whiteSpace: 'pre-wrap', color: 'text.secondary' }}>{notice.body}</Typography>
          </Box>
        ))}
      </List>
    </Card>
  )
}
