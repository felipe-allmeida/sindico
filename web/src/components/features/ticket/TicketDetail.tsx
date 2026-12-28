import Box from '@mui/material/Box'
import MuiLink from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useLayoutEffect, useRef, type ReactElement, type ReactNode } from 'react'
import { Link as RouterLink } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useMarkUrgent, useResolveTicket, useTicket } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import { Permission } from '../../../api/types'
import { useCurrentUser } from '../../../app/session/me'
import { greetingName, roleLabel } from '../../../lib/labels'
import { panelBottom } from '../../../theme/bars'
import { Button } from '../../design-system/button/Button'
import { Confirm } from '../../design-system/confirm/Confirm'
import { DetailHeader } from '../../design-system/detail-header/DetailHeader'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { MoreMenu } from '../../design-system/more-menu/MoreMenu'
import { Page } from '../../design-system/page/Page'
import { Skeleton } from '../../design-system/skeleton/Skeleton'
import { conversationItems } from './conversation'
import { useOpener } from './Opener'
import { TicketComposer } from './TicketComposer'
import { TicketConversation } from './TicketConversation'
import { TicketFacts } from './TicketFacts'
import { TicketProperties } from './TicketProperties'
import { useAtLeast } from './useAtLeast'

export type TicketDetailProps = {
  id: string
  /** The address of the list, with its filter and search, for the way back. */
  back: string
  /** The request is the whole screen, as on a phone: it carries the way back and the title of the page. */
  standalone?: boolean
}

/** The width from which the card of a request has room for the column of properties beside the conversation. */
const roomForProperties = 690

/** The width of the column of properties. */
const propertiesWidth = 272

/**
 * One request. Beside the list, on a wide screen, it is a card as high as the window: the subject, the button to close
 * it, the properties in a column on the right and the box to answer stay still, and only the messages scroll. A card
 * too narrow for the column says the same properties in a line under the subject. Alone, on a phone, the page scrolls
 * with the way back and the button to close pinned at the top and the box to answer pinned at the bottom. Either way
 * the conversation opens at its last message.
 */
export function TicketDetail({ id, back, standalone = false }: TicketDetailProps): ReactElement {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const details = useTicket(id)
  const resolve = useResolveTicket(id)
  const mark = useMarkUrgent(id)
  const ticket = details.data?.ticket
  const mine = ticket?.openedByUserId === me.userId
  const team = me.can(Permission.TicketsHandle)
  const answering = team && !mine
  const opener = useOpener(ticket?.openedByUserId ?? '', answering && me.can(Permission.MembersRead))
  const [card, roomy] = useAtLeast(roomForProperties)
  const column = roomy && !standalone
  const scroller = useRef<HTMLDivElement | null>(null)
  const end = useRef<HTMLDivElement | null>(null)

  const items = details.data ? conversationItems(details.data.messages, details.data.attachments ?? []) : []
  const said = items.length
  // The conversation opens at its last message and follows a new one; changing a property leaves the scroll alone.
  useLayoutEffect(() => {
    if (said === 0) return
    if (standalone) end.current?.scrollIntoView?.({ block: 'end' })
    else if (scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight
  }, [said, standalone, column])

  const frame = (children: ReactNode) => standalone
    ? <Page>{children}</Page>
    : (
      // As high as the window, like the list beside it: what is inside decides what scrolls.
      <Box component="article" ref={card} aria-label={ticket?.subject} sx={{
        minWidth: 0, position: 'sticky', top: 20, height: 'calc(100dvh - 40px)', minHeight: 420, display: 'flex', overflow: 'hidden',
        border: 1, borderColor: 'divider', borderRadius: 2, bgcolor: 'background.paper',
      }}>
        {children}
      </Box>
    )

  if (details.isPending) return frame(<Box sx={{ flex: 1, p: standalone ? 0 : 2.5 }}><Skeleton rows={4} label={t('Loading the request…')} /></Box>)
  if (details.isError) return frame(
    <Stack spacing={1.5} sx={{ flex: 1, alignItems: 'flex-start', p: standalone ? 0 : 2.5 }}>
      <ErrorNote>{errorMessage(details.error)}</ErrorNote>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 2 }}>
        <Button variant="outlined" color="inherit" size="small" onClick={() => void details.refetch()}>{t('Try again')}</Button>
        <MuiLink component={RouterLink} to={back} variant="body2" sx={{ textUnderlineOffset: 4 }}>{t('Back to requests')}</MuiLink>
      </Box>
    </Stack>,
  )

  const { ticket: request, events } = details.data
  const resolved = request.status === 'Resolved'
  const canMark = team && !resolved
  const openedBy = mine ? t('You') : answering ? opener.name : t('Person of the building')
  const unit = answering ? opener.homes.join(', ') : ''
  const sub = standalone ? 'h2' : 'h3'

  // Closing is always in sight and asks once more in its own place; the urgency goes to a menu only where the column does not fit.
  const actions = !resolved && (
    <Box sx={{ ml: 'auto', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: 0.5, minWidth: 0 }}>
      {canMark && !column && (
        <MoreMenu label={t('More actions')} items={[{ label: request.urgent ? t('Remove the urgency') : t('Mark as urgent'), onClick: () => mark.mutate(!request.urgent) }]} />
      )}
      <Confirm as="ghost" label={t('Close it')} name={t('Close the request')} yes={t('Close it')} pending={resolve.isPending}
        onConfirm={() => resolve.mutate()} question={answering ? t('The person who opened it is told.') : t('A new message reopens it.')} />
    </Box>
  )

  const errors = (
    <>
      {resolve.isError && <ErrorNote>{errorMessage(resolve.error)}</ErrorNote>}
      {mark.isError && <ErrorNote>{errorMessage(mark.error)}</ErrorNote>}
    </>
  )

  const heading = (
    <Typography variant="h6" component={sub}>
      {t('Conversation')} <Box component="span" sx={{ color: 'text.secondary', fontWeight: 400 }}>({said})</Box>
    </Typography>
  )

  const conversation = (
    <TicketConversation ticketId={request.id} items={items} openerName={answering && opener.found ? opener.name : ''}
      resolvedAt={resolved ? request.resolvedAt : null} myName={me.name} onPage={standalone} />
  )

  const composer = (
    <TicketComposer ticketId={request.id} answering={answering} resolved={resolved} compact={standalone}
      replyTo={answering && opener.found ? greetingName(opener.name) : ''} sentAs={`${me.name} · ${roleLabel(me.role)}`} />
  )

  if (standalone) return frame(
    <>
      <DetailHeader pinned back={back} backLabel={t('Back to requests')} title={request.subject} top={actions || undefined}>
        <TicketFacts ticket={request} openedBy={openedBy} unit={unit} protocol />
      </DetailHeader>
      {errors}
      <Box component="section" aria-label={t('Conversation')} sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2, borderTop: 1, borderColor: 'divider' }}>
        {heading}
        {conversation}
      </Box>
      {/* Above the bar of the menu on a phone; a short conversation leaves it right under the last message. */}
      <Box sx={{ position: 'sticky', bottom: panelBottom, zIndex: 5, mx: -1.75, px: 1.75, py: 1, bgcolor: 'background.default', borderTop: 1, borderColor: 'divider' }}>
        {composer}
      </Box>
      <Box ref={end} aria-hidden sx={{ scrollMarginBottom: 160 }} />
    </>,
  )

  return frame(
    <>
      <Box sx={{ minWidth: 0, minHeight: 0, flex: 1, display: 'flex', flexDirection: 'column', gap: 1.5, p: 2.5 }}>
        <Stack component="header" spacing={1} sx={{ flex: 'none' }}>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 1.5, rowGap: 0.5, minHeight: 36 }}>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}>{t('Protocol {{number}}', { number: request.number })}</Typography>
            {actions}
          </Box>
          <Typography variant="heading" component="h2" sx={{ overflowWrap: 'anywhere' }}>{request.subject}</Typography>
          {!column && <TicketFacts ticket={request} openedBy={openedBy} unit={unit} />}
          {errors}
        </Stack>
        <Box component="section" aria-label={t('Conversation')} sx={{ minHeight: 0, flex: 1, display: 'flex', flexDirection: 'column', gap: 1.5, pt: 1.5, borderTop: 1, borderColor: 'divider' }}>
          {heading}
          <Box ref={scroller} sx={{ minHeight: 0, flex: 1, overflowY: 'auto', mx: -1, px: 1, pb: 0.5 }}>{conversation}</Box>
          <Box sx={{ flex: 'none' }}>{composer}</Box>
        </Box>
      </Box>
      {column && (
        <Box component="aside" aria-label={t('Properties')} sx={{ flex: 'none', width: propertiesWidth, overflowY: 'auto', p: 2.5, borderLeft: 1, borderColor: 'divider' }}>
          <TicketProperties ticket={request} openedBy={openedBy} unit={unit} events={team ? events : null} heading="h3"
            onUrgent={canMark ? (urgent) => mark.mutate(urgent) : undefined} pending={mark.isPending} />
        </Box>
      )}
    </>,
  )
}
