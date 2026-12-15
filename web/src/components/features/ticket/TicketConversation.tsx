import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { TicketAttachment, TicketMessage } from '../../../api/types'
import { whenLabel } from '../../../lib/dates'
import { initials } from '../../../lib/labels'
import { Avatar } from '../../design-system/avatar/Avatar'
import { Icon } from '../../design-system/icon/Icon'
import { FileLink } from '../files/FileLink'
import { ago } from '../tickets/ago'
import { bare } from './ticket'

type TicketConversationProps = {
  ticketId: string
  messages: TicketMessage[]
  attachments: TicketAttachment[]
  /** The name of the person who opened it, for the messages that are neither the reader's nor the team's. */
  openerName: string
  /** When the request was resolved, said at the end of the conversation; null while it is not. */
  resolvedAt: string | null
  /** The level of the heading over the files, under the heading of the request. */
  headingLevel: 'h3' | 'h4'
  /** The reader's own name, for the initials beside their messages. */
  myName: string
}

/** The messages of a request one under the other, each with who wrote it and when, and the files sent with it. */
export function TicketConversation({ ticketId, messages, attachments, openerName, resolvedAt, headingLevel, myName }: TicketConversationProps): ReactElement {
  const { t } = useTranslation()

  return (
    <>
      <Box component="ol" aria-label={t('Messages')} sx={{ ...bare, display: 'flex', flexDirection: 'column', gap: 2 }}>
        {messages.map((m) => {
          const who = m.mine ? t('You') : m.fromTeam ? t('Management team') : openerName
          return (
            <Box component="li" key={m.id} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
              <Avatar alt="">{m.fromTeam && !m.mine ? <Icon name="Building" size={20} /> : initials(m.mine ? myName : who)}</Avatar>
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography component="p" variant="body2" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 1 }}>
                  <Box component="b" sx={{ fontWeight: 600 }}>{who}</Box>
                  <Box component="span" title={whenLabel(m.at)} sx={{ typography: 'caption', color: 'text.secondary' }}>{ago(m.at)}</Box>
                </Typography>
                <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{m.body}</Typography>
              </Box>
            </Box>
          )
        })}
        {resolvedAt && (
          <Typography component="li" variant="caption" title={whenLabel(resolvedAt)} sx={{ color: 'text.secondary', pl: 6 }}>{t('Closed {{when}}', { when: ago(resolvedAt) })}</Typography>
        )}
      </Box>

      {attachments.length > 0 && (
        <Box component="section" aria-label={t('Files of the request')} sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
          <Typography variant="h6" component={headingLevel}>{t('Files of the request')}</Typography>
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
