import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useSearchParams } from 'react-router'
import { useNotices, useTeamNotices } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission, type Notice } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { AddButton } from '../../components/design-system/add-button/AddButton'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Page } from '../../components/design-system/page/Page'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { Skeleton } from '../../components/design-system/skeleton/Skeleton'
import { Split } from '../../components/design-system/split/Split'
import { NoticeCard } from '../../components/features/notices/NoticeCard'
import { isWaiting, NoticeDetail } from '../../components/features/notices/NoticeDetail'
import { NoticeList } from '../../components/features/notices/NoticeList'
import { WriteNotice } from '../../components/features/notices/WriteNotice'
import { groupNotices } from '../../components/features/notices/noticeGroups'

/** The name of a stretch of time over its notices, with a line running to the edge. */
const groupHeading = {
  display: 'flex', alignItems: 'center', gap: 1.25, m: 0, mb: 1,
  fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'text.secondary',
  '&::after': { content: '""', flex: 1, borderTop: 1, borderColor: 'divider' },
} as const

export function NoticesPage() {
  const me = useCurrentUser()
  return me.can(Permission.BuildingWrite) ? <TeamNotices condoName={me.condoName} /> : <ResidentNotices />
}

/** The notices waiting for their time first, the soonest on top, then the ones that went out, newest first. */
function inOrder(notices: readonly Notice[]): Notice[] {
  const waiting = notices.filter(isWaiting).sort((a, b) => Date.parse(a.scheduledFor ?? a.publishedAt) - Date.parse(b.scheduledFor ?? b.publishedAt))
  const sent = notices.filter((notice) => !isWaiting(notice)).sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
  return [...waiting, ...sent]
}

/**
 * The notices as who publishes them sees: the list on one side and, on the other, the notice open or the form that
 * writes one or changes one that waits. On a phone, one of the two at a time. What is open is in the address, so it
 * survives a reload.
 */
function TeamNotices({ condoName }: { condoName: string }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [search, setSearch] = useState('')
  const notices = useTeamNotices()
  const all = inOrder(notices.data ?? [])
  // Only a notice that still waits is changed: the address of one that went out shows the notice.
  const editing = all.find((notice) => notice.id === params.get('edit') && isWaiting(notice))
  const writing = params.has('write') || !!editing
  const chosen = all.find((notice) => notice.id === (params.get('notice') ?? params.get('edit')))
  // On a wide screen the first notice is open until another is chosen. On a phone the list comes first.
  const open = chosen ?? (writing ? undefined : all[0])
  const listOnPhone = !writing && !chosen
  const show = (notice: Notice) => navigate(`/notices?notice=${notice.id}`)

  return (
    <Page>
      <Split side="left" asideWidth={380} aside={
        <Stack spacing={2} sx={{ minWidth: 0, display: { xs: listOnPhone ? 'flex' : 'none', lg: 'flex' } }}>
          <PageHeader title={t('Notices')}>
            <AddButton label={t('Write notice')} to="/notices?write" hiddenOnPhone={!listOnPhone} />
          </PageHeader>
          {notices.isPending && <Skeleton rows={4} />}
          {notices.isError && <ErrorNote>{errorMessage(notices.error)}</ErrorNote>}
          {notices.data?.length === 0 && <EmptyState>{t('No notices at the moment.')}</EmptyState>}
          {all.length > 0 && <NoticeList notices={all} currentId={editing?.id ?? (writing ? undefined : open?.id)} search={search} onSearch={setSearch} />}
        </Stack>
      }>
        <Box sx={{ display: { xs: listOnPhone ? 'none' : 'block', lg: 'block' } }}>
          {editing
            ? <WriteNotice key={editing.id} condoName={condoName} editing={editing} onClose={() => show(editing)} onSent={show} />
            : writing
              ? <WriteNotice condoName={condoName} onClose={() => navigate('/notices')} onSent={show} />
              : open && <NoticeDetail key={open.id} notice={open} onCancelled={() => navigate('/notices')} />}
        </Box>
      </Split>
    </Page>
  )
}

/** The notices as a resident reads them: one under the other, in groups by when they were published. */
function ResidentNotices() {
  const { t } = useTranslation()
  const notices = useNotices()
  const groups = groupNotices(notices.data ?? [])

  return (
    <Page>
      <PageHeader title={t('Notices')} />
      {notices.isPending && <Skeleton rows={4} />}
      {notices.isError && <ErrorNote>{errorMessage(notices.error)}</ErrorNote>}
      {notices.data?.length === 0 && <EmptyState>{t('No notices at the moment.')}</EmptyState>}
      {groups.map((group) => (
        <Box component="section" key={group.label} aria-label={group.label}>
          <Typography variant="caption" component="h2" sx={groupHeading}>{group.label}</Typography>
          {/* One notice under the other, the full width, as they are read. */}
          <Stack sx={{ gap: 1.5 }}>
            {group.notices.map((notice) => <NoticeCard key={notice.id} notice={notice} />)}
          </Stack>
        </Box>
      ))}
    </Page>
  )
}
