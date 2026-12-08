import { Link, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useConversation, useConversations, useMembers, useUnits } from '../api/queries'
import { errorMessage } from '../api/client'
import { Permission } from '../api/types'
import { useCurrentUser } from '../app/me'
import { FileLink, Photo } from '../components/files'
import { Card, ErrorNote, Loading, cx } from '../components/ui'
import { whenLabel } from '../lib/dates'
import { unitLabel } from '../lib/labels'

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
    <div className="flex max-w-[820px] flex-col gap-5">
      <header>
        <h1 className="text-[32px] leading-tight">{t('Conversations')}</h1>
        <p className="text-muted">{t('What people asked the WhatsApp assistant and what it answered.')}</p>
      </header>

      {conversations.isPending && <Loading />}
      {conversations.isError && <ErrorNote>{errorMessage(conversations.error)}</ErrorNote>}
      {conversations.data?.length === 0 && <p className="text-muted">{t('Nobody talked to the assistant yet.')}</p>}
      {conversations.data && conversations.data.length > 0 && (
        <Card>
          <ul className="divide-y divide-line">
            {conversations.data.map((c) => (
              <li key={c.userId} className="py-3 first:pt-0 last:pb-0">
                <Link to={`/conversations/${c.userId}`} className="-mx-2 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg px-2 py-1 hover:bg-accent-soft">
                  <span className="min-w-0 flex-1 basis-56">
                    <b className="block truncate font-semibold">{names.get(c.userId) ?? t('Person of the building')}</b>
                    <span className="text-[13.5px] text-muted">{(unitsOf.get(c.userId) ?? []).join(', ')}</span>
                  </span>
                  <span className="text-[13.5px] text-muted">{t('{{count}} messages sent', { count: c.asked })}</span>
                  <span className="text-[13.5px] text-muted">{whenLabel(c.lastAt)}</span>
                </Link>
              </li>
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
      <Link to="/conversations" className="text-[14.5px] text-muted underline underline-offset-4">‹ {t('Back to conversations')}</Link>
      <h1 className="text-[28px] leading-tight">{name}</h1>

      {messages.isPending && <Loading />}
      {messages.isError && <ErrorNote>{errorMessage(messages.error)}</ErrorNote>}
      {messages.data?.length === 0 && <p className="text-muted">{t('No messages yet.')}</p>}
      <ul className="flex flex-col gap-3">
        {messages.data?.map((m) => (
          <li key={m.id} className={cx('max-w-[85%] rounded-2xl border px-4 py-3', m.fromPerson ? 'self-start border-line bg-surface' : 'self-end border-accent bg-accent-soft')}>
            <p className="mb-1 text-[13px] text-muted">{m.fromPerson ? name : t('Assistant')} · {whenLabel(m.at)}</p>
            {m.text && <p className="whitespace-pre-line break-words">{m.text}</p>}
            {m.fileName && (m.isImage
              ? <div className="mt-2"><Photo path={`/conversations/${userId}/messages/${m.id}/file`} label={m.text || m.fileName} /></div>
              : <p className="mt-1"><FileLink path={`/conversations/${userId}/messages/${m.id}/file`}>{m.fileName}</FileLink></p>)}
            {!m.fileName && m.files > 0 && <p className="text-[14px] text-muted">{t('{{count}} files', { count: m.files })}</p>}
            {!m.text && m.files === 0 && <p className="text-[14px] text-muted">{t('Message without text, such as an audio.')}</p>}
          </li>
        ))}
      </ul>
    </div>
  )
}
