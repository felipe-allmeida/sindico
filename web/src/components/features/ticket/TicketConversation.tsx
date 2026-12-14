import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { TicketAttachment, TicketMessage } from '../../../api/types'
import { whenLabel } from '../../../lib/dates'
import { FileLink } from '../files/FileLink'
import { bare } from './ticket'

type TicketConversationProps = {
  ticketId: string
  messages: TicketMessage[]
  attachments: TicketAttachment[]
}

export function TicketConversation({ ticketId, messages, attachments }: TicketConversationProps): ReactElement {
  const { t } = useTranslation()

  return (
    <>
      <Box component="ol" aria-label={t('Messages')} sx={{ ...bare, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        {messages.map((m) => (
          <Box component="li" key={m.id}
            sx={[
              { maxWidth: '85%', borderRadius: 2, border: 1, px: 2, py: 1.5 },
              m.mine
                ? { alignSelf: 'flex-end', borderColor: 'primary.main', bgcolor: 'primary.soft' }
                : { alignSelf: 'flex-start', borderColor: 'divider', bgcolor: 'background.paper' },
            ]}>
            <Typography component="p" variant="caption" sx={{ mb: 0.5, fontWeight: 600, color: 'text.secondary' }}>
              {m.mine ? t('You') : m.fromTeam ? t('Management team') : t('Person who opened it')} · {whenLabel(m.at)}
            </Typography>
            <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{m.body}</Typography>
          </Box>
        ))}
      </Box>

      {attachments.length > 0 && (
        <Box component="section" aria-label={t('Files of the request')} sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
          <Typography variant="h5" component="h2" sx={{ lineHeight: 1.45 }}>{t('Files of the request')}</Typography>
          <Box component="ul" sx={{ ...bare, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
            {attachments.map((file) => (
              <Typography component="li" variant="body2" key={file.id}>
                <FileLink path={`/tickets/${ticketId}/attachments/${file.id}/file`}>{file.fileName}</FileLink>
                <Box component="span" sx={{ color: 'text.secondary' }}> · {whenLabel(file.at)}</Box>
              </Typography>
            ))}
          </Box>
        </Box>
      )}
    </>
  )
}
