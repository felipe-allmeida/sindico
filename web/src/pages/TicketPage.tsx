import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { usePostMessage, useResolveTicket, useTicket } from '../api/queries'
import { errorMessage } from '../api/client'
import { Permission } from '../api/types'
import { useCurrentUser } from '../app/me'
import { Button, Card, ErrorNote, Field, Loading, Tag, cx, inputClass } from '../components/ui'
import { FileLink } from '../components/files'
import { whenLabel } from '../lib/dates'
import { categoryLabel, ticketStatusLabel } from '../lib/labels'
import { messageSchema, type MessageForm } from '../lib/schemas'
import { ResponseBadge } from './TicketsPage'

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
    <div className="flex flex-col gap-3">
      <ErrorNote>{errorMessage(details.error)}</ErrorNote>
      <Link to="/tickets" className="underline underline-offset-4">{t('Back to requests')}</Link>
    </div>
  )

  const { ticket, messages, attachments = [] } = details.data
  const resolved = ticket.status === 'Resolved'
  const mine = ticket.openedByUserId === me.userId
  const answering = me.can(Permission.TicketsHandle) && !mine

  return (
    <div className="flex max-w-[760px] flex-col gap-5">
      <Link to="/tickets" className="text-[14.5px] text-muted underline underline-offset-4">‹ {t('Back to requests')}</Link>
      <header className="flex flex-col gap-2">
        <h1 className="text-[28px] leading-tight">{ticket.subject}</h1>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[14px] text-muted">
          <span>{t('Protocol {{number}}', { number: ticket.number })}</span>
          <Tag>{categoryLabel(ticket.category)}</Tag>
          <span>{t('Opened {{when}}', { when: whenLabel(ticket.openedAt) })}</span>
          <span>{ticketStatusLabel(ticket.status)}</span>
          <ResponseBadge ticket={ticket} />
        </div>
      </header>

      <ol className="flex flex-col gap-3" aria-label={t('Messages')}>
        {messages.map((m) => (
          <li key={m.id} className={cx('max-w-[85%] rounded-2xl border px-4 py-3', m.mine ? 'self-end border-accent bg-accent-soft' : 'self-start border-line bg-surface')}>
            <p className="mb-1 text-[13px] font-semibold text-muted">
              {m.mine ? t('You') : m.fromTeam ? t('Management team') : t('Person who opened it')} · {whenLabel(m.at)}
            </p>
            <p className="whitespace-pre-wrap break-words">{m.body}</p>
          </li>
        ))}
      </ol>

      {attachments.length > 0 && (
        <section className="flex flex-col gap-1" aria-label={t('Files of the request')}>
          <h2 className="text-[15px] font-bold">{t('Files of the request')}</h2>
          <ul className="flex flex-col gap-1">
            {attachments.map((file) => (
              <li key={file.id} className="text-[14.5px]">
                <FileLink path={`/tickets/${ticket.id}/attachments/${file.id}/file`}>{file.fileName}</FileLink>
                <span className="text-muted"> · {whenLabel(file.at)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Card>
        <form onSubmit={send} noValidate className="flex flex-col gap-3">
          <Field label={answering ? t('Answer') : t('New message')} htmlFor="reply" error={bodyError}
            hint={resolved && !answering ? t('Sending a message reopens the request.') : undefined}>
            <textarea id="reply" rows={3} className={inputClass} aria-invalid={!!bodyError} {...form.register('body')} />
          </Field>
          {post.isError && <ErrorNote>{errorMessage(post.error)}</ErrorNote>}
          {resolve.isError && <ErrorNote>{errorMessage(resolve.error)}</ErrorNote>}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={post.isPending}>{t('Send')}</Button>
            {!resolved && (
              <Button variant="ghost" disabled={resolve.isPending} onClick={() => resolve.mutate()}>{t('Mark as resolved')}</Button>
            )}
          </div>
        </form>
      </Card>
    </div>
  )
}
