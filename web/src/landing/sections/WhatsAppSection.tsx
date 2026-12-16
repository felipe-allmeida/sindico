import Box from '@mui/material/Box'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactElement, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from '../../components/design-system/icon/Icon'
import { chats, type Chat, type ChatMessage } from '../content'
import { LandingSection } from './LandingSection'

/** The example conversations on WhatsApp, side by side on a wide screen and one below the other on a phone. */
export function WhatsAppSection(): ReactElement {
  const { t } = useTranslation()
  return (
    <LandingSection id="whatsapp" title={t('What the conversation on WhatsApp looks like')}>
      <Stack spacing={2.5}>
        <Typography variant="title" component="p" sx={{ fontWeight: 400, maxWidth: '48rem' }}>
          {t('The resident writes as to a person, and the assistant answers at any hour. Examples with made-up data.')}
        </Typography>
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(3, minmax(0, 1fr))' } }}>
          {chats().map((chat) => <ChatWindow key={chat.title} chat={chat} />)}
        </Box>
      </Stack>
    </LandingSection>
  )
}

/** One conversation drawn as a WhatsApp window: its subject on top and the messages below. */
function ChatWindow({ chat }: { chat: Chat }): ReactElement {
  return (
    <Paper component="figure" variant="outlined" sx={{ display: 'flex', flexDirection: 'column', borderRadius: 2, overflow: 'hidden' }}>
      <Stack component="figcaption" direction="row" spacing={1} sx={{
        alignItems: 'center', bgcolor: 'rail.main', color: 'rail.contrastText', px: 2, py: 1.5,
      }}>
        <Icon name="WhatsApp" size={20} />
        <Typography variant="body2" sx={{ fontWeight: 700 }}>{chat.title}</Typography>
      </Stack>
      <Stack spacing={1} sx={{ flex: 1, p: 2, bgcolor: 'background.paper' }}>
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
      bgcolor: resident ? 'primary.soft' : 'background.default', border: resident ? 0 : 1, borderColor: 'divider',
    }}>
      {!resident && <Typography variant="caption" component="p" sx={{ fontWeight: 700, color: 'primary.main' }}>{t('Virtual assistant')}</Typography>}
      <Typography variant="body2" sx={{ whiteSpace: 'pre-line' }}>{bold(message.text)}</Typography>
      {message.file && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1, p: 1, borderRadius: 1, bgcolor: 'background.paper' }}>
          <Box sx={{ color: 'primary.main', display: 'flex' }}><Icon name="Folder" size={20} /></Box>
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
