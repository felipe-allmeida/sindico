import { Link, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useConversation, useConversations, useMembers, useUnits } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission } from '../../api/types'
import { useCurrentUser } from '../../app/me'
import { FileLink } from '../../components/features/files/FileLink'
import { Photo } from '../../components/features/files/Photo'
import { Card } from '../../components/base/Card'
import { ErrorNote } from '../../components/base/ErrorNote'
import { Loading } from '../../components/base/Loading'
import { cx } from '../../lib/cx'
import { PageHeader } from '../../components/composed/PageHeader'
import { ListItem } from '../../components/base/List'
import { EmptyState } from '../../components/composed/EmptyState'
import { DetailHeader } from '../../components/composed/DetailHeader'
import { whenLabel } from '../../lib/dates'
import { unitLabel } from '../../lib/labels'

/** Names and units of the people, for whoever may read them. */
function usePeople() {
  const me = useCurrentUser()
  const members = useMembers(me.can(Permission.MembersRead))
  const units = useUnits(me.can(Permission.UnitsRead))
  const names = new Map((members.data ?? []).map((m) => [m.userId, m.name]))
  const unitsOf = new Map<string, string[]>()
  for (const unit of units.data ?? [])
    for (const r of unit.residents) unitsOf.set(r.userId, [...(unitsOf.get(r.userId) ?? []), unitLabel(unit)])
  return { names, unitsOf }
}

export function ConversationsPage() {
  const { t } = useTranslation()
  const conversations = useConversations()
  const { names, unitsOf } = usePeople()

  return (
    <div className="flex max-w-reading flex-col gap-5">
      <PageHeader title={t('Conversations')} description={t('What people asked the WhatsApp assistant and what it answered.')} />

      {conversations.isPending && <Loading />}
      {conversations.isError && <ErrorNote>{errorMessage(conversations.error)}</ErrorNote>}
      {conversations.data?.length === 0 && <EmptyState>{t('Nobody talked to the assistant yet.')}</EmptyState>}
      {conversations.data && conversations.data.length > 0 && (
        <Card>
          <ul className="divide-y divide-line">
            {conversations.data.map((c) => (
              <ListItem key={c.userId}>
                <Link to={`/conversations/${c.userId}`} className="-mx-2 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-field px-2 py-1 hover:bg-accent-soft">
                  <span className="min-w-0 flex-1 basis-56">
                    <b className="block truncate font-semibold">{names.get(c.userId) ?? t('Person of the building')}</b>
                    <span className="text-caption text-muted">{(unitsOf.get(c.userId) ?? []).join(', ')}</span>
                  </span>
                  <span className="text-caption text-muted">{t('{{count}} messages sent', { count: c.asked })}</span>
                  <span className="text-caption text-muted">{whenLabel(c.lastAt)}</span>
                </Link>
              </ListItem>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}

export function ConversationPage() {
  const { t } = useTranslation()
  const { userId = '' } = useParams()
  const messages = useConversation(userId)
  const { names } = usePeople()
  const name = names.get(userId) ?? t('Person of the building')

  return (
    <div className="flex max-w-[760px] flex-col gap-5">
      <DetailHeader back="/conversations" backLabel={t('Back to conversations')} title={name} />

      {messages.isPending && <Loading />}
      {messages.isError && <ErrorNote>{errorMessage(messages.error)}</ErrorNote>}
      {messages.data?.length === 0 && <EmptyState>{t('No messages yet.')}</EmptyState>}
      <ul className="flex flex-col gap-3">
        {messages.data?.map((m) => (
          <li key={m.id} className={cx('max-w-[85%] rounded-card border px-4 py-3', m.fromPerson ? 'self-start border-line bg-surface' : 'self-end border-accent bg-accent-soft')}>
            <p className="mb-1 text-caption text-muted">{m.fromPerson ? name : t('Assistant')} · {whenLabel(m.at)}</p>
            {m.text && <p className="whitespace-pre-line break-words">{m.text}</p>}
            {m.fileName && (m.isImage
              ? <div className="mt-2"><Photo path={`/conversations/${userId}/messages/${m.id}/file`} label={m.text || m.fileName} /></div>
              : <p className="mt-1"><FileLink path={`/conversations/${userId}/messages/${m.id}/file`}>{m.fileName}</FileLink></p>)}
            {!m.fileName && m.files > 0 && <p className="text-small text-muted">{t('{{count}} files', { count: m.files })}</p>}
            {!m.text && m.files === 0 && <p className="text-small text-muted">{t('Message without text, such as an audio.')}</p>}
          </li>
        ))}
      </ul>
    </div>
  )
}
