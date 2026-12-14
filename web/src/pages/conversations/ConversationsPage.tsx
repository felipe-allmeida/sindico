import Stack from '@mui/material/Stack'
import { useTranslation } from 'react-i18next'
import { useConversations } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Loading } from '../../components/design-system/loading/Loading'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { usePeople } from '../../components/features/conversations/usePeople'
import { ConversationsCard } from '../../components/features/conversations/ConversationsCard'

export function ConversationsPage() {
  const { t } = useTranslation()
  const conversations = useConversations()
  const { names, unitsOf } = usePeople()

  return (
    <Stack spacing={2.5} sx={{ maxWidth: 820 }}>
      <PageHeader title={t('Conversations')} description={t('What people asked the WhatsApp assistant and what it answered.')} />

      {conversations.isPending && <Loading />}
      {conversations.isError && <ErrorNote>{errorMessage(conversations.error)}</ErrorNote>}
      {conversations.data?.length === 0 && <EmptyState>{t('Nobody talked to the assistant yet.')}</EmptyState>}
      {conversations.data && conversations.data.length > 0 && (
        <ConversationsCard conversations={conversations.data} names={names} unitsOf={unitsOf} />
      )}
    </Stack>
  )
}
