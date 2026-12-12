import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useMembers, usePostMessage, useResolveTicket, useTicket, useUnits } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission } from '../../api/types'
import { useCurrentUser } from '../../app/me'
import { Button } from '../../components/base/Button'
import { Card } from '../../components/base/Card'
import { ErrorNote } from '../../components/base/ErrorNote'
import { Field } from '../../components/base/Field'
import { Loading } from '../../components/base/Loading'
import { Tag } from '../../components/base/Tag'
import { cx } from '../../lib/cx'
import { Textarea } from '../../components/base/Textarea'
import { Page } from '../../components/base/Page'
import { DetailHeader } from '../../components/composed/DetailHeader'
import { FileLink } from '../../components/features/files/FileLink'
import { whenLabel } from '../../lib/dates'
import { categoryLabel, ticketStatusLabel, unitLabel } from '../../lib/labels'
import { messageSchema, type MessageForm } from '../../lib/schemas'
import { ResponseBadge } from '../../components/features/tickets/ResponseBadge'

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
    <Page>
      <DetailHeader back="/tickets" backLabel={t('Back to requests')} title={ticket.subject}>
        <p className="text-small text-muted">{t('Protocol {{number}}', { number: ticket.number })}</p>
      </DetailHeader>

      {/* The conversation on one side, and what the request is and where it stands on the other. */}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="flex flex-col gap-5">
      <ol className="flex flex-col gap-3" aria-label={t('Messages')}>
        {messages.map((m) => (
          <li key={m.id} className={cx('max-w-[85%] rounded-card border px-4 py-3', m.mine ? 'self-end border-accent bg-accent-soft' : 'self-start border-line bg-surface')}>
            <p className="mb-1 text-caption font-semibold text-muted">
              {m.mine ? t('You') : m.fromTeam ? t('Management team') : t('Person who opened it')} · {whenLabel(m.at)}
            </p>
            <p className="whitespace-pre-wrap break-words">{m.body}</p>
          </li>
        ))}
      </ol>

      {attachments.length > 0 && (
        <section className="flex flex-col gap-1" aria-label={t('Files of the request')}>
          <h2 className="text-body font-bold">{t('Files of the request')}</h2>
          <ul className="flex flex-col gap-1">
            {attachments.map((file) => (
              <li key={file.id} className="text-small">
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
            <Textarea id="reply" rows={3} aria-invalid={!!bodyError} {...form.register('body')} />
          </Field>
          {post.isError && <ErrorNote>{errorMessage(post.error)}</ErrorNote>}
          <Button type="submit" disabled={post.isPending} className="w-fit">{t('Send')}</Button>
        </form>
      </Card>
      </div>

      <aside className="flex flex-col gap-3">
        <Card title={t('Status')}>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">{ticketStatusLabel(ticket.status)}</span>
            <ResponseBadge ticket={ticket} />
          </div>
          {resolve.isError && <ErrorNote>{errorMessage(resolve.error)}</ErrorNote>}
          {!resolved && (
            <Button className="mt-3" disabled={resolve.isPending} onClick={() => resolve.mutate()}>{t('Close the request')}</Button>
          )}
          {resolved && answering && <p className="mt-2 text-small text-muted">{t('Sending a message reopens the request.')}</p>}
        </Card>

        <Card title={t('Details')}>
          <dl className="grid grid-cols-[110px_minmax(0,1fr)] gap-x-3 gap-y-2 text-small">
            <dt className="text-muted">{t('Protocol')}</dt>
            <dd>{ticket.number}</dd>
            <dt className="text-muted">{t('Category')}</dt>
            <dd><Tag>{categoryLabel(ticket.category)}</Tag></dd>
            <dt className="text-muted">{t('Opened by')}</dt>
            <dd>{mine ? t('You') : answering ? <Opener userId={ticket.openedByUserId} /> : t('Person of the building')}</dd>
            {ticket.firstResponseAt === null && <>
              <dt className="text-muted">{t('Answer by')}</dt>
              <dd>{whenLabel(ticket.responseDueAt)}</dd>
            </>}
          </dl>
        </Card>

        <Card title={t('Timeline')}>
          <ol className="flex flex-col gap-3">
            <Step done label={t('Opened {{when}}', { when: whenLabel(ticket.openedAt) })} />
            <Step done={ticket.firstResponseAt !== null}
              label={ticket.firstResponseAt ? t('First answer {{when}}', { when: whenLabel(ticket.firstResponseAt) }) : t('Waiting for the first answer')} />
            <Step done={resolved}
              label={resolved && ticket.resolvedAt ? t('Closed {{when}}', { when: whenLabel(ticket.resolvedAt) }) : t('Not closed yet')} />
          </ol>
        </Card>
      </aside>
      </div>
    </Page>
  )
}

/** One moment of the request: a filled dot when it happened, an empty one while it is still to come. */
function Step({ done, label }: { done: boolean; label: string }) {
  return (
    <li className={cx('flex items-start gap-3 text-small', !done && 'text-muted')}>
      <span aria-hidden className={cx('mt-1.5 size-2.5 flex-none rounded-full border', done ? 'border-good bg-good' : 'border-line')} />
      <span>{label}</span>
    </li>
  )
}

/** Who opened the request, by name and unit, as the team sees it. */
function Opener({ userId }: { userId: string }) {
  const { t } = useTranslation()
  const members = useMembers()
  const units = useUnits()
  const name = members.data?.find((m) => m.userId === userId)?.name ?? t('Person of the building')
  const homes = (units.data ?? []).filter((u) => u.residents.some((r) => r.userId === userId)).map(unitLabel)
  return <>{name}{homes.length > 0 && <span className="block text-caption text-muted">{homes.join(', ')}</span>}</>
}
