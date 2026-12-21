import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import { useInfo } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Loading } from '../../components/design-system/loading/Loading'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { Page } from '../../components/design-system/page/Page'
import { infoTopics } from '../../lib/infoTopics'
import { InfoGroupCard } from '../../components/features/info/InfoGroupCard'
import { OwnInfoCard } from '../../components/features/info/OwnInfoCard'
import { BrandCard } from '../../components/features/info/BrandCard'

const groups = [...new Set(infoTopics.map((topic) => topic.group))]

// Columns the cards flow into, so a short card leaves no hole beside a tall one.
const columns = { columns: '420px', columnGap: 1.5, '& > *': { mb: 1.5, breakInside: 'avoid' } } as const

/** What residents ask about the building: the topics every building has, and the ones this building added. */
export function InfoPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const writes = me.can(Permission.BuildingWrite)
  const info = useInfo()
  const items = info.data ?? []
  const byTopic = new Map(items.filter((i) => i.topic).map((i) => [i.topic as string, i]))
  const own = items.filter((i) => !i.topic)
  const filled = infoTopics.filter((topic) => byTopic.has(topic.key)).length

  return (
    <Page>
      <PageHeader title={t('Building information')} description={t('What residents ask most about the building. The WhatsApp assistant answers from what is written here.')} />

      {me.can(Permission.ContractWrite) && <BrandCard />}

      {info.isPending && <Loading />}
      {info.isError && <ErrorNote>{errorMessage(info.error)}</ErrorNote>}

      {info.data && writes && (
        <Stack sx={{ gap: 0.75 }}>
          <Typography sx={{ fontWeight: 600 }}>{t('{{filled}} of {{total}} topics filled in', { filled, total: infoTopics.length })}</Typography>
          <Box role="progressbar" aria-valuemin={0} aria-valuemax={infoTopics.length} aria-valuenow={filled} aria-label={t('Topics filled in')}
            sx={{ height: 8, overflow: 'hidden', borderRadius: 999, bgcolor: 'divider' }}>
            <Box sx={{ height: '100%', borderRadius: 999, bgcolor: 'success.main', width: `${(filled / infoTopics.length) * 100}%` }} />
          </Box>
        </Stack>
      )}

      {info.data && !writes && items.length === 0 && <EmptyState>{t('Nothing was registered about the building yet.')}</EmptyState>}

      {info.data && (
        <Box sx={columns}>
          {groups.map((group) => {
            const topics = infoTopics.filter((topic) => topic.group === group && (writes || byTopic.has(topic.key)))
            if (topics.length === 0) return null
            return (
              <InfoGroupCard key={group} group={group} topics={topics} writes={writes} byTopic={byTopic} />
            )
          })}

          {(writes || own.length > 0) && (
            <OwnInfoCard writes={writes} own={own} />
          )}
        </Box>
      )}
    </Page>
  )
}
