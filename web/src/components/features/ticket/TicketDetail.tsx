import Box from '@mui/material/Box'
import MuiLink from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useState, type ReactElement, type ReactNode } from 'react'
import { Link as RouterLink } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useMarkUrgent, useResolveTicket, useTicket } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import { Permission } from '../../../api/types'
import { useCurrentUser } from '../../../app/session/me'
import { greetingName } from '../../../lib/labels'
import { Button } from '../../design-system/button/Button'
import { Confirm } from '../../design-system/confirm/Confirm'
import { DetailHeader } from '../../design-system/detail-header/DetailHeader'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { MoreMenu } from '../../design-system/more-menu/MoreMenu'
import { Page } from '../../design-system/page/Page'
import { Skeleton } from '../../design-system/skeleton/Skeleton'
import { useOpener } from './Opener'
import { TicketComposer } from './TicketComposer'
import { TicketConversation } from './TicketConversation'
import { TicketFacts } from './TicketFacts'

export type TicketDetailProps = {
  id: string
  /** The address of the list, with its filter and search, for the way back. */
  back: string
  /** The request is the whole screen, as on a phone: it carries the way back and the title of the page. */
  standalone?: boolean
}

/**
 * One request: its protocol and a menu of its actions on the top line, its subject, what it is and where it stands,
 * the conversation and the box to write in. Beside the list on a wide screen; alone, with the way back, on a phone.
 */
export function TicketDetail({ id, back, standalone = false }: TicketDetailProps): ReactElement {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const details = useTicket(id)
  const resolve = useResolveTicket(id)
  const mark = useMarkUrgent(id)
  const [closing, setClosing] = useState(false)
  const ticket = details.data?.ticket
  const mine = ticket?.openedByUserId === me.userId
  const answering = me.can(Permission.TicketsHandle) && !mine
  const opener = useOpener(ticket?.openedByUserId ?? '', answering && me.can(Permission.MembersRead))
  const sub = standalone ? 'h2' : 'h3'

  const frame = (children: ReactNode) => standalone
    ? <Page>{children}</Page>
    : (
      <Box component="article" aria-label={ticket?.subject} sx={{
        minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2, p: 2.5, border: 1, borderColor: 'divider', borderRadius: 2, bgcolor: 'background.paper',
      }}>
        {children}
      </Box>
    )

  if (details.isPending) return frame(<Skeleton rows={4} label={t('Loading the request…')} />)
  if (details.isError) return frame(
    <Stack spacing={1.5} sx={{ alignItems: 'flex-start' }}>
      <ErrorNote>{errorMessage(details.error)}</ErrorNote>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 2 }}>
        <Button variant="outlined" color="inherit" size="small" onClick={() => void details.refetch()}>{t('Try again')}</Button>
        <MuiLink component={RouterLink} to={back} variant="body2" sx={{ textUnderlineOffset: 4 }}>{t('Back to requests')}</MuiLink>
      </Box>
    </Stack>,
  )

  const { ticket: request, messages, attachments = [] } = details.data
  const resolved = request.status === 'Resolved'

  const top = (
    <>
      <Typography variant="caption" sx={{ color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}>{t('Protocol {{number}}', { number: request.number })}</Typography>
      {!resolved && (
        <Box sx={{ ml: 'auto', my: -0.5 }}>
          <MoreMenu label={t('More actions')} items={[
            ...(me.can(Permission.TicketsHandle)
              ? [{ label: request.urgent ? t('Remove the urgency') : t('Mark as urgent'), onClick: () => mark.mutate(!request.urgent) }]
              : []),
            { label: t('Close the request'), onClick: () => setClosing(true) },
          ]} />
        </Box>
      )}
    </>
  )

  const confirm = closing && !resolved && (
    <Confirm asking onBack={() => setClosing(false)} label={t('Close the request')} name={t('Close the request')} yes={t('Close it')}
      pending={resolve.isPending} onConfirm={() => { setClosing(false); resolve.mutate() }}
      question={answering ? t('The person who opened it is told.') : t('A new message reopens it.')} />
  )

  return frame(
    <>
      {standalone
        ? <DetailHeader back={back} backLabel={t('Back to requests')} title={request.subject} top={top}>{confirm}</DetailHeader>
        : (
          <Stack component="header" spacing={1}>
            <Box sx={{ display: 'flex', alignItems: 'center', columnGap: 1.5, minHeight: 32 }}>{top}</Box>
            <Typography variant="heading" component="h2" sx={{ overflowWrap: 'anywhere' }}>{request.subject}</Typography>
            {confirm}
          </Stack>
        )}
      {resolve.isError && <ErrorNote>{errorMessage(resolve.error)}</ErrorNote>}
      {mark.isError && <ErrorNote>{errorMessage(mark.error)}</ErrorNote>}

      <TicketFacts ticket={request} unit={answering ? opener.homes.join(', ') : ''}
        openedBy={mine ? t('You') : answering ? opener.name : t('Person of the building')} />

      <Box component="section" aria-label={t('Conversation')} sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2, borderTop: 1, borderColor: 'divider' }}>
        <Typography variant="h6" component={sub}>
          {t('Conversation')} <Box component="span" sx={{ color: 'text.secondary', fontWeight: 400 }}>({messages.length})</Box>
        </Typography>
        <TicketConversation ticketId={request.id} messages={messages} attachments={attachments} openerName={opener.name}
          resolvedAt={resolved ? request.resolvedAt : null} headingLevel={standalone ? 'h3' : 'h4'} myName={me.name} />
        <TicketComposer ticketId={request.id} answering={answering} resolved={resolved} myName={me.name}
          replyTo={answering && opener.found ? greetingName(opener.name) : ''} />
      </Box>
    </>,
  )
}
