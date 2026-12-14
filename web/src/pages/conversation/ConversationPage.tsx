import Stack from '@mui/material/Stack'
import { useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useConversation } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Loading } from '../../components/design-system/loading/Loading'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { DetailHeader } from '../../components/design-system/detail-header/DetailHeader'
import { usePeople } from '../../components/features/conversations/usePeople'
import { ConversationMessages } from '../../components/features/conversation/ConversationMessages'

export function ConversationPage() {
  const { t } = useTranslation()
  const { userId = '' } = useParams()
  const messages = useConversation(userId)
  const { names } = usePeople()
  const name = names.get(userId) ?? t('Person of the building')

  return (
    <Stack spacing={2.5} sx={{ maxWidth: 760 }}>
      <DetailHeader back="/conversations" backLabel={t('Back to conversations')} title={name} />

      {messages.isPending && <Loading />}
      {messages.isError && <ErrorNote>{errorMessage(messages.error)}</ErrorNote>}
      {messages.data?.length === 0 && <EmptyState>{t('No messages yet.')}</EmptyState>}
      <ConversationMessages messages={messages.data} name={name} userId={userId} />
    </Stack>
  )
}
