import Box from '@mui/material/Box'
import MuiLink from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link as RouterLink, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useMembers, usePostMessage, useResolveTicket, useTicket, useUnits } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { Button } from '../../components/design-system/button/Button'
import { Card } from '../../components/design-system/card/Card'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Field } from '../../components/design-system/field/Field'
import { Loading } from '../../components/design-system/loading/Loading'
import { Tag } from '../../components/design-system/tag/Tag'
import { Textarea } from '../../components/design-system/textarea/Textarea'
import { Page } from '../../components/design-system/page/Page'
import { DetailHeader } from '../../components/design-system/detail-header/DetailHeader'
import { FileLink } from '../../components/features/files/FileLink'
import { whenLabel } from '../../lib/dates'
import { categoryLabel, ticketStatusLabel, unitLabel } from '../../lib/labels'
import { messageSchema, type MessageForm } from '../../lib/schemas'
import { ResponseBadge } from '../../components/features/tickets/ResponseBadge'

/** A list drawn without bullets or the space the browser gives it. */
const bare = { listStyle: 'none', m: 0, p: 0 } as const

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
      <Box sx={{ display: 'grid', alignItems: 'start', gap: 2.5, gridTemplateColumns: { lg: 'minmax(0, 1fr) 360px' } }}>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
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
                <FileLink path={`/tickets/${ticket.id}/attachments/${file.id}/file`}>{file.fileName}</FileLink>
                <Box component="span" sx={{ color: 'text.secondary' }}> · {whenLabel(file.at)}</Box>
              </Typography>
            ))}
          </Box>
        </Box>
      )}

      <Card>
        <Box component="form" onSubmit={send} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <Field label={answering ? t('Answer') : t('New message')} htmlFor="reply" error={bodyError}
            hint={resolved && !answering ? t('Sending a message reopens the request.') : undefined}>
            <Textarea id="reply" rows={3} aria-invalid={!!bodyError} {...form.register('body')} />
          </Field>
          {post.isError && <ErrorNote>{errorMessage(post.error)}</ErrorNote>}
          <Box><Button variant="contained" type="submit" fullWidth={false} disabled={post.isPending}>{t('Send')}</Button></Box>
        </Box>
      </Card>
      </Box>

      <Stack component="aside" spacing={1.5}>
        <Card title={t('Status')}>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
            <Box component="span" sx={{ fontWeight: 600 }}>{ticketStatusLabel(ticket.status)}</Box>
            <ResponseBadge ticket={ticket} />
          </Box>
          {resolve.isError && <ErrorNote>{errorMessage(resolve.error)}</ErrorNote>}
          {!resolved && (
            <Box sx={{ mt: 1.5 }}><Button variant="contained" disabled={resolve.isPending} onClick={() => resolve.mutate()}>{t('Close the request')}</Button></Box>
          )}
          {resolved && answering && <Typography variant="body2" sx={{ mt: 1, color: 'text.secondary' }}>{t('Sending a message reopens the request.')}</Typography>}
        </Card>

        <Card title={t('Details')}>
          <Box component="dl" sx={{ m: 0, display: 'grid', gridTemplateColumns: '110px minmax(0, 1fr)', columnGap: 1.5, rowGap: 1, typography: 'body2' }}>
            <Box component="dt" sx={{ color: 'text.secondary' }}>{t('Protocol')}</Box>
            <Box component="dd" sx={{ m: 0 }}>{ticket.number}</Box>
            <Box component="dt" sx={{ color: 'text.secondary' }}>{t('Category')}</Box>
            <Box component="dd" sx={{ m: 0 }}><Tag>{categoryLabel(ticket.category)}</Tag></Box>
            <Box component="dt" sx={{ color: 'text.secondary' }}>{t('Opened by')}</Box>
            <Box component="dd" sx={{ m: 0 }}>{mine ? t('You') : answering ? <Opener userId={ticket.openedByUserId} /> : t('Person of the building')}</Box>
            {ticket.firstResponseAt === null && <>
              <Box component="dt" sx={{ color: 'text.secondary' }}>{t('Answer by')}</Box>
              <Box component="dd" sx={{ m: 0 }}>{whenLabel(ticket.responseDueAt)}</Box>
            </>}
          </Box>
        </Card>

        <Card title={t('Timeline')}>
          <Box component="ol" sx={{ ...bare, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <Step done label={t('Opened {{when}}', { when: whenLabel(ticket.openedAt) })} />
            <Step done={ticket.firstResponseAt !== null}
              label={ticket.firstResponseAt ? t('First answer {{when}}', { when: whenLabel(ticket.firstResponseAt) }) : t('Waiting for the first answer')} />
            <Step done={resolved}
              label={resolved && ticket.resolvedAt ? t('Closed {{when}}', { when: whenLabel(ticket.resolvedAt) }) : t('Not closed yet')} />
          </Box>
        </Card>
      </Stack>
      </Box>
    </Page>
  )
}

/** One moment of the request: a filled dot when it happened, an empty one while it is still to come. */
function Step({ done, label }: { done: boolean; label: string }) {
  return (
    <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, typography: 'body2', color: done ? undefined : 'text.secondary' }}>
      <Box component="span" aria-hidden
        sx={{ mt: 0.75, width: 10, height: 10, flex: 'none', borderRadius: '50%', border: 1, borderColor: done ? 'success.main' : 'divider', bgcolor: done ? 'success.main' : undefined }} />
      <span>{label}</span>
    </Box>
  )
}

/** Who opened the request, by name and unit, as the team sees it. */
function Opener({ userId }: { userId: string }) {
  const { t } = useTranslation()
  const members = useMembers()
  const units = useUnits()
  const name = members.data?.find((m) => m.userId === userId)?.name ?? t('Person of the building')
  const homes = (units.data ?? []).filter((u) => u.residents.some((r) => r.userId === userId)).map(unitLabel)
  return <>{name}{homes.length > 0 && <Typography component="span" variant="caption" sx={{ display: 'block', color: 'text.secondary' }}>{homes.join(', ')}</Typography>}</>
}
