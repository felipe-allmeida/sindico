import type { ChatMessage } from '../../../api/types'
import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import { FileLink } from '../files/FileLink'
import { Photo } from '../files/Photo'
import { whenLabel } from '../../../lib/dates'

type ConversationMessagesProps = {
  messages: ChatMessage[] | undefined
  name: string
  userId: string
}

export function ConversationMessages({ messages, name, userId }: ConversationMessagesProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      {messages?.map((m) => (
        <Box component="li" key={m.id}
          sx={[
            { maxWidth: 'min(85%, 72ch)', borderRadius: 2, border: 1, px: 2, py: 1.5 },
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
  )
}
