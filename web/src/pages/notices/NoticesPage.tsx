import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNotices } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { Button } from '../../components/design-system/button/Button'
import { Column } from '../../components/design-system/column/Column'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Page } from '../../components/design-system/page/Page'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { Row } from '../../components/design-system/row/Row'
import { Skeleton } from '../../components/design-system/skeleton/Skeleton'
import { NewNotice } from '../../components/features/notices/NewNotice'
import { NoticeCard } from '../../components/features/notices/NoticeCard'
import { groupNotices } from '../../components/features/notices/noticeGroups'

/** The name of a stretch of time over its notices, with a line running to the edge. */
const groupHeading = {
  display: 'flex', alignItems: 'center', gap: 1.25, m: 0, mb: 1,
  fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'text.secondary',
  '&::after': { content: '""', flex: 1, borderTop: 1, borderColor: 'divider' },
} as const

export function NoticesPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const writes = me.can(Permission.BuildingWrite)
  const [writing, setWriting] = useState(false)
  const notices = useNotices()
  const groups = groupNotices(notices.data ?? [])

  return (
    <Page>
      <PageHeader title={t('Notices')}>
        {writes && !writing && <Button variant="contained" onClick={() => setWriting(true)}>{t('Write notice')}</Button>}
      </PageHeader>

      {/* The notice is written on top of the list, which stays in its place below. */}
      {writing && <Box sx={{ maxWidth: 820 }}><NewNotice onClose={() => setWriting(false)} /></Box>}

      {notices.isPending && <Skeleton rows={4} />}
      {notices.isError && <ErrorNote>{errorMessage(notices.error)}</ErrorNote>}
      {notices.data?.length === 0 && <EmptyState>{t('No notices at the moment.')}</EmptyState>}
      {groups.map((group) => (
        <Box component="section" key={group.label} aria-label={group.label}>
          <Typography variant="caption" component="h2" sx={groupHeading}>{group.label}</Typography>
          <Row spacing={1.5} autoColumns={{ minWidth: 340 }}>
            {group.notices.map((notice) => (
              <Column key={notice.id} stretch><NoticeCard notice={notice} writes={writes} /></Column>
            ))}
          </Row>
        </Box>
      ))}
    </Page>
  )
}
