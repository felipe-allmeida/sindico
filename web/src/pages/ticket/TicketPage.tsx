import { Row } from '../../components/design-system/row/Row'
import { Column } from '../../components/design-system/column/Column'
import Box from '@mui/material/Box'
import MuiLink from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link as RouterLink, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { usePostMessage, useResolveTicket, useTicket } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Loading } from '../../components/design-system/loading/Loading'
import { Page } from '../../components/design-system/page/Page'
import { DetailHeader } from '../../components/design-system/detail-header/DetailHeader'
import { messageSchema, type MessageForm } from '../../lib/schemas'
import { TicketConversation } from '../../components/features/ticket/TicketConversation'
import { TicketReplyCard } from '../../components/features/ticket/TicketReplyCard'
import { TicketStatusCard } from '../../components/features/ticket/TicketStatusCard'
import { TicketDetailsCard } from '../../components/features/ticket/TicketDetailsCard'
import { TicketTimelineCard } from '../../components/features/ticket/TicketTimelineCard'

export function TicketPage() {
  const { t } = useTranslation()
  const { id = '' } = useParams()
  const me = useCurrentUser()
  const details = useTicket(id)
  const post = usePostMessage(id)
  const resolve = useResolveTicket(id)
  const form = useForm<MessageForm>({ resolver: zodResolver(messageSchema), defaultValues: { body: '' } })
  const bodyError = form.formState.errors.body?.message

  const send = form.handleSubmit(async ({ body }) => {
    const ok = await post.mutateAsync(body).then(() => true, () => false)
    if (ok) form.reset()
  })

  if (details.isPending) return <Loading />
  if (details.isError) return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <ErrorNote>{errorMessage(details.error)}</ErrorNote>
      <MuiLink component={RouterLink} to="/tickets" sx={{ textUnderlineOffset: 4 }}>{t('Back to requests')}</MuiLink>
    </Box>
  )

  const { ticket, messages, attachments = [] } = details.data
  const resolved = ticket.status === 'Resolved'
  const mine = ticket.openedByUserId === me.userId
  const answering = me.can(Permission.TicketsHandle) && !mine

  return (
    <Page>
      <DetailHeader back="/tickets" backLabel={t('Back to requests')} title={ticket.subject}>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('Protocol {{number}}', { number: ticket.number })}</Typography>
      </DetailHeader>

      {/* The conversation on one side, and what the request is and where it stands on the other. */}
      <Row spacing={2.5} alignItems="flex-start">
        <Column lg={7} xl={8}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
            <TicketConversation ticketId={ticket.id} messages={messages} attachments={attachments} />

            <TicketReplyCard send={send} answering={answering} bodyError={bodyError} resolved={resolved}
              form={form} failed={post.isError} error={post.error} pending={post.isPending} />
          </Box>
        </Column>

        <Column lg={5} xl={4}>
          <Stack component="aside" spacing={1.5}>
            <TicketStatusCard ticket={ticket} resolve={resolve} resolved={resolved} answering={answering} />

            <TicketDetailsCard ticket={ticket} mine={mine} answering={answering} />

            <TicketTimelineCard ticket={ticket} resolved={resolved} />
          </Stack>
        </Column>
      </Row>
    </Page>
  )
}
