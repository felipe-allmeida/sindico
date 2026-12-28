import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { whenLabel } from '../../../lib/dates'
import { initials } from '../../../lib/labels'
import { Avatar } from '../../design-system/avatar/Avatar'
import { Icon } from '../../design-system/icon/Icon'
import { MessageBubble, type BubbleTone } from '../../design-system/message-bubble/MessageBubble'
import { Tag } from '../../design-system/tag/Tag'
import { FileLink } from '../files/FileLink'
import { ago } from '../tickets/ago'
import { ConversationPhoto } from './ConversationPhoto'
import { authorLabel, type ConversationItem } from './conversation'
import { bare } from './ticket'

type TicketConversationProps = {
  ticketId: string
  /** The messages and the files, in the order of the conversation. */
  items: ConversationItem[]
  /** The name of the person who opened it, when the reader may know it; empty otherwise. */
  openerName: string
  /** When the request was resolved, said at the end of the conversation; null while it is not. */
  resolvedAt: string | null
  /** The reader's own name, for the initials beside their messages. */
  myName: string
  /** The conversation sits on the page and not on a card, so the balloons of the person carry a line around them. */
  onPage: boolean
}

/**
 * The conversation of a request, as in a messaging app: who opened it on the left, the team and the assistant on the
 * right, each balloon with who wrote it and when. A photo shows where it arrived and other files are links, in the
 * same order. The side is never the only sign: the name, the role and the word "Automatic" say who speaks.
 */
export function TicketConversation({ ticketId, items, openerName, resolvedAt, myName, onPage }: TicketConversationProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Box component="ol" aria-label={t('Messages')} sx={{ ...bare, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      {items.map((item) => {
        const author = authorLabel(item, openerName || t('Person who opened it'))
        const person = item.origin === 'Person'
        const name = person ? (item.mine ? myName : (item.kind === 'message' && item.authorName) || openerName) : item.kind === 'message' ? item.authorName ?? '' : ''
        const tone: BubbleTone = item.origin === 'Assistant' ? 'accent' : item.origin === 'Team' ? 'soft' : onPage ? 'paper' : 'muted'
        return (
          <MessageBubble key={`${item.kind}-${item.id}`} side={person ? 'left' : 'right'} tone={tone} author={author}
            tag={item.origin === 'Assistant' ? <Tag>{t('Automatic')}</Tag> : undefined}
            when={ago(item.at)} whenTitle={whenLabel(item.at)}
            avatar={<Avatar alt="">{item.origin === 'Assistant' ? <Icon name="Sparkle" size={18} /> : name ? initials(name) : <Icon name={person ? 'Person' : 'Building'} size={20} />}</Avatar>}>
            {item.kind === 'message'
              ? <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{item.body}</Typography>
              : item.isImage
                ? <Box sx={{ mt: 0.5 }}><ConversationPhoto path={`/tickets/${ticketId}/attachments/${item.id}/file`} name={item.fileName} /></Box>
                : <Typography variant="body2"><FileLink path={`/tickets/${ticketId}/attachments/${item.id}/file`}>{item.fileName}</FileLink></Typography>}
          </MessageBubble>
        )
      })}
      {resolvedAt && (
        <Typography component="li" variant="caption" title={whenLabel(resolvedAt)} sx={{ color: 'text.secondary', textAlign: 'center' }}>{t('Closed {{when}}', { when: ago(resolvedAt) })}</Typography>
      )}
    </Box>
  )
}
