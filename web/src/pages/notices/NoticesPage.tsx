import Stack from '@mui/material/Stack'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNotices } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { Button } from '../../components/design-system/button/Button'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Loading } from '../../components/design-system/loading/Loading'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { NewNotice } from '../../components/features/notices/NewNotice'
import { NoticeCard } from '../../components/features/notices/NoticeCard'

export function NoticesPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const writes = me.can(Permission.BuildingWrite)
  const [writing, setWriting] = useState(false)
  const notices = useNotices()

  return (
    <Stack sx={{ maxWidth: 820, gap: 2.5 }}>
      <PageHeader title={t('Notices')} description={t('What the management team has to tell the whole building.')}>
      {writes && !writing && <Button variant="contained" onClick={() => setWriting(true)}>{t('Write notice')}</Button>}
      </PageHeader>

      {writing && <NewNotice onClose={() => setWriting(false)} />}

      {notices.isPending && <Loading />}
      {notices.isError && <ErrorNote>{errorMessage(notices.error)}</ErrorNote>}
      {notices.data?.length === 0 && <EmptyState>{t('No notices at the moment.')}</EmptyState>}
      {notices.data?.map((notice) => <NoticeCard key={notice.id} notice={notice} writes={writes} />)}
    </Stack>
  )
}
