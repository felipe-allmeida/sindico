import Box from '@mui/material/Box'
import MuiLink from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useRef, type ReactElement, type ReactNode } from 'react'
import { Link as RouterLink } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useResolveTicket, useTicket } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import { Permission } from '../../../api/types'
import { useCurrentUser } from '../../../app/session/me'
import { Button } from '../../design-system/button/Button'
import { Confirm } from '../../design-system/confirm/Confirm'
import { DetailHeader } from '../../design-system/detail-header/DetailHeader'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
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
 * One request: its actions at the top (answer, resolve), what it is and where it stands, the conversation and the box
 * to write in. Beside the list on a wide screen; alone, with the way back, on a phone.
 */
export function TicketDetail({ id, back, standalone = false }: TicketDetailProps): ReactElement {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const details = useTicket(id)
  const resolve = useResolveTicket(id)
  const field = useRef<HTMLTextAreaElement>(null)
  const ticket = details.data?.ticket
  const mine = ticket?.openedByUserId === me.userId
  const answering = me.can(Permission.TicketsHandle) && !mine
  const opener = useOpener(ticket?.openedByUserId ?? '', answering && me.can(Permission.MembersRead))
  const sub = standalone ? 'h2' : 'h3'

  const frame = (children: ReactNode) => standalone
    ? <Page>{children}</Page>
    : (
      <Box component="article" aria-label={ticket?.subject} sx={{
        minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2.5, p: 2.5, border: 1, borderColor: 'divider', borderRadius: 2, bgcolor: 'background.paper',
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

  const actions = (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 2, rowGap: 1 }}>
      <Typography variant="body2" sx={{ color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}>{t('Protocol {{number}}', { number: request.number })}</Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
        <Button variant="outlined" color="inherit" onClick={() => field.current?.focus()}>{answering ? t('Answer it') : t('Write')}</Button>
        {!resolved && (
          <Confirm as="ghost" label={t('Close the request')} yes={t('Close it')} pending={resolve.isPending} onConfirm={() => resolve.mutate()}
            question={answering ? t('The person who opened it is told.') : t('A new message reopens it.')} />
        )}
      </Box>
    </Box>
  )

  return frame(
    <>
      {standalone
        ? <DetailHeader back={back} backLabel={t('Back to requests')} title={request.subject}>{actions}</DetailHeader>
        : (
          <Stack component="header" spacing={1}>
            <Typography variant="headline" component="h2" sx={{ overflowWrap: 'anywhere' }}>{request.subject}</Typography>
            {actions}
          </Stack>
        )}
      {resolve.isError && <ErrorNote>{errorMessage(resolve.error)}</ErrorNote>}

      <TicketFacts ticket={request} openedBy={mine ? t('You') : answering ? (
        <>{opener.name}{opener.homes.length > 0 && <Typography component="span" variant="caption" sx={{ display: 'block', color: 'text.secondary' }}>{opener.homes.join(', ')}</Typography>}</>
      ) : t('Person of the building')} />

      <Box component="section" aria-label={t('Conversation')} sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2, borderTop: 1, borderColor: 'divider' }}>
        <Typography variant="h6" component={sub}>
          {t('Conversation')} <Box component="span" sx={{ color: 'text.secondary', fontWeight: 400 }}>({messages.length})</Box>
        </Typography>
        <TicketConversation ticketId={request.id} messages={messages} attachments={attachments} openerName={opener.name}
          resolvedAt={resolved ? request.resolvedAt : null} headingLevel={standalone ? 'h3' : 'h4'} myName={me.name} />
        <TicketComposer ticketId={request.id} answering={answering} resolved={resolved} fieldRef={field} />
      </Box>
    </>,
  )
}
