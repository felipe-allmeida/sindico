import Box from '@mui/material/Box'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactElement, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { FolderIcon } from '../components/icons'
import { chats, type Chat, type ChatMessage } from './content'

/** The example conversations on WhatsApp, side by side on a wide screen and one below the other on a phone. */
export function Chats(): ReactElement {
  return (
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(3, 1fr)' }, alignItems: 'start' }}>
      {chats().map((chat) => <ChatWindow key={chat.title} chat={chat} />)}
    </Box>
  )
}

/** One conversation drawn as a WhatsApp window: its subject on top and the messages below. */
function ChatWindow({ chat }: { chat: Chat }): ReactElement {
  return (
    <Paper component="figure" variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
      <Typography component="figcaption" variant="body2" sx={{ bgcolor: 'rail.main', color: 'rail.contrastText', px: 2, py: 1.25, fontWeight: 700 }}>
        {chat.title}
      </Typography>
      <Stack spacing={1} sx={{ p: 1.5, bgcolor: 'background.default' }}>
        {chat.messages.map((message, index) => <Bubble key={index} message={message} />)}
      </Stack>
    </Paper>
  )
}

/** One message: the resident on the right, the assistant on the left with its label, as WhatsApp shows them. */
function Bubble({ message }: { message: ChatMessage }): ReactElement {
  const { t } = useTranslation()
  const resident = message.from === 'resident'
  return (
    <Box sx={{
      alignSelf: resident ? 'flex-end' : 'flex-start', maxWidth: '88%', px: 1.5, py: 1, borderRadius: 1.5,
      bgcolor: resident ? 'primary.soft' : 'background.paper', border: resident ? 0 : 1, borderColor: 'divider',
    }}>
      {!resident && <Typography variant="caption" component="p" sx={{ fontWeight: 700, color: 'primary.main' }}>{t('Virtual assistant')}</Typography>}
      <Typography variant="body2" sx={{ whiteSpace: 'pre-line' }}>{bold(message.text)}</Typography>
      {message.file && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1, p: 1, borderRadius: 1, bgcolor: 'background.default' }}>
          <Box sx={{ color: 'primary.main', display: 'flex' }}><FolderIcon width={20} height={20} aria-hidden /></Box>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>{message.file}</Typography>
        </Box>
      )}
      <Typography variant="caption" component="p" sx={{ textAlign: 'right', color: 'text.secondary' }}>{message.time}</Typography>
    </Box>
  )
}

/** The text with the parts between asterisks in bold, as WhatsApp shows them. */
function bold(text: string): ReactNode[] {
  return text.split('*').map((part, index) => (index % 2 === 1 ? <b key={index}>{part}</b> : part))
}
