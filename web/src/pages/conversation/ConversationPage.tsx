import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useConversation } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { FileLink } from '../../components/features/files/FileLink'
import { Photo } from '../../components/features/files/Photo'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Loading } from '../../components/design-system/loading/Loading'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { DetailHeader } from '../../components/design-system/detail-header/DetailHeader'
import { whenLabel } from '../../lib/dates'
import { usePeople } from '../../components/features/conversations/usePeople'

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
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        {messages.data?.map((m) => (
          <Box component="li" key={m.id}
            sx={[
              { maxWidth: '85%', borderRadius: 2, border: 1, px: 2, py: 1.5 },
              m.fromPerson
                ? { alignSelf: 'flex-start', borderColor: 'divider', bgcolor: 'background.paper' }
                : { alignSelf: 'flex-end', borderColor: 'primary.main', bgcolor: 'primary.soft' },
            ]}>
            <Typography component="p" variant="caption" sx={{ mb: 0.5, color: 'text.secondary' }}>{m.fromPerson ? name : t('Assistant')} · {whenLabel(m.at)}</Typography>
            {m.text && <Typography sx={{ whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{m.text}</Typography>}
            {m.fileName && (m.isImage
              ? <Box sx={{ mt: 1 }}><Photo path={`/conversations/${userId}/messages/${m.id}/file`} label={m.text || m.fileName} /></Box>
              : <Typography sx={{ mt: 0.5 }}><FileLink path={`/conversations/${userId}/messages/${m.id}/file`}>{m.fileName}</FileLink></Typography>)}
            {!m.fileName && m.files > 0 && <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('{{count}} files', { count: m.files })}</Typography>}
            {!m.text && m.files === 0 && <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('Message without text, such as an audio.')}</Typography>}
          </Box>
        ))}
      </Box>
    </Stack>
  )
}
