import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useInfo, useRemoveInfo, useSaveInfo, useSaveTopic } from '../api/queries'
import { errorMessage } from '../api/client'
import { Permission, type BuildingInfo } from '../api/types'
import { useCurrentUser } from '../app/me'
import { Button, Card, ErrorNote, Field, Loading, cx, inputClass } from '../components/ui'
import { infoTopics, type InfoTopic } from '../lib/infoTopics'

const groups = [...new Set(infoTopics.map((topic) => topic.group))]
// Columns the cards flow into, so a short card leaves no hole beside a tall one.
const columns = 'columns-[420px] gap-3 [&>*]:mb-3 [&>*]:break-inside-avoid'

/** What residents ask about the building: the topics every building has, and the ones this building added. */
export function InfoPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const writes = me.can(Permission.BuildingWrite)
  const info = useInfo()
  const items = info.data ?? []
  const byTopic = new Map(items.filter((i) => i.topic).map((i) => [i.topic as string, i]))
  const own = items.filter((i) => !i.topic)
  const filled = infoTopics.filter((topic) => byTopic.has(topic.key)).length

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="text-[32px] leading-tight">{t('Building information')}</h1>
        <p className="text-muted">{t('What residents ask most about the building. The WhatsApp assistant answers from what is written here.')}</p>
      </header>

      {info.isPending && <Loading />}
      {info.isError && <ErrorNote>{errorMessage(info.error)}</ErrorNote>}

      {info.data && writes && (
        <div className="flex flex-col gap-1.5">
          <p className="text-[15px] font-semibold">{t('{{filled}} of {{total}} topics filled in', { filled, total: infoTopics.length })}</p>
          <div className="h-2 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuemin={0} aria-valuemax={infoTopics.length} aria-valuenow={filled}
            aria-label={t('Topics filled in')}>
            <div className="h-full rounded-full bg-good" style={{ width: `${(filled / infoTopics.length) * 100}%` }} />
          </div>
        </div>
      )}

      {info.data && !writes && items.length === 0 && <p className="text-muted">{t('Nothing was registered about the building yet.')}</p>}

      {info.data && (
        <div className={columns}>
          {groups.map((group) => {
            const topics = infoTopics.filter((topic) => topic.group === group && (writes || byTopic.has(topic.key)))
            if (topics.length === 0) return null
            return (
              <div key={group}><Card title={t(group)}>
                <ul className="flex flex-col divide-y divide-line">
                  {topics.map((topic) => (
                    <li key={topic.key} className="py-4 first:pt-0 last:pb-0">
                      {writes ? <TopicForm topic={topic} saved={byTopic.get(topic.key)} /> : <Shown title={t(topic.title)} text={byTopic.get(topic.key)?.text ?? ''} />}
                    </li>
                  ))}
                </ul>
              </Card></div>
            )
          })}

          {(writes || own.length > 0) && (
            <div><Card title={t('Only in this building')}>
              {writes && <p className="mb-3 text-[14px] text-muted">{t('Anything else residents ask that is not in the list.')}</p>}
              <ul className="flex flex-col divide-y divide-line">
                {own.map((item) => (
                  <li key={item.id} className="py-4 first:pt-0">
                    {writes ? <OwnItem item={item} /> : <Shown title={item.title} text={item.text} />}
                  </li>
                ))}
                {writes && <li className="py-4 first:pt-0 last:pb-0"><OwnForm /></li>}
              </ul>
            </Card></div>
          )}
        </div>
      )}
    </div>
  )
}

function Shown({ title, text }: { title: string; text: string }) {
  return (
    <>
      <h3 className="font-semibold">{title}</h3>
      <p className="whitespace-pre-line text-[15px]">{text}</p>
    </>
  )
}

/** One topic of the list: the question that guides the answer, and the answer of this building. */
function TopicForm({ topic, saved }: { topic: InfoTopic; saved?: BuildingInfo }) {
  const { t } = useTranslation()
  const save = useSaveTopic()
  const [text, setText] = useState(saved?.text ?? '')
  const changed = text.trim() !== (saved?.text ?? '')
  const id = `info-${topic.key}`

  return (
    <form className="flex flex-col gap-2" noValidate
      onSubmit={(event) => { event.preventDefault(); save.mutate({ topic: topic.key, title: t(topic.title), text }) }}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className="font-semibold">{t(topic.title)}</label>
        <span className={cx('rounded-full px-2.5 py-0.5 text-[13px] font-semibold', saved ? 'bg-good-soft text-good' : 'border border-warn text-warn')}>
          {saved ? t('Filled in') : t('To fill in')}
        </span>
      </div>
      <p className="text-[14px] text-muted">{t(topic.question)}</p>
      <textarea id={id} rows={2} maxLength={2000} className={inputClass} placeholder={t(topic.example)} value={text} onChange={(e) => setText(e.target.value)} />
      {save.isError && <ErrorNote>{errorMessage(save.error)}</ErrorNote>}
      {changed && (
        <Button type="submit" disabled={save.isPending} className="w-fit" aria-label={t('Save {{title}}', { title: t(topic.title) })}>
          {save.isPending ? t('Sending…') : t('Save')}
        </Button>
      )}
    </form>
  )
}

/** An item the team created for this building, with the means to change and remove it. */
function OwnItem({ item }: { item: BuildingInfo }) {
  const { t } = useTranslation()
  const remove = useRemoveInfo()
  const [editing, setEditing] = useState(false)
  if (editing) return <OwnForm item={item} onClose={() => setEditing(false)} />

  return (
    <>
      <Shown title={item.title} text={item.text} />
      {remove.isError && <ErrorNote>{errorMessage(remove.error)}</ErrorNote>}
      <div className="mt-2 flex gap-4">
        <button type="button" onClick={() => setEditing(true)} aria-label={t('Edit {{name}}', { name: item.title })}
          className="text-[14px] text-muted underline underline-offset-4">{t('Edit')}</button>
        <button type="button" disabled={remove.isPending} onClick={() => remove.mutate(item.id)} aria-label={t('Remove {{title}}', { title: item.title })}
          className="text-[14px] text-muted underline underline-offset-4 disabled:opacity-60">{t('Remove')}</button>
      </div>
    </>
  )
}

function OwnForm({ item, onClose }: { item?: BuildingInfo; onClose?: () => void }) {
  const { t } = useTranslation()
  const save = useSaveInfo()
  const [title, setTitle] = useState(item?.title ?? '')
  const [text, setText] = useState(item?.text ?? '')
  const [missing, setMissing] = useState(false)
  const id = item?.id ?? 'new'

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    const incomplete = title.trim() === '' || text.trim() === ''
    setMissing(incomplete)
    if (incomplete) return
    const ok = await save.mutateAsync({ id: item?.id, title, text }).then(() => true, () => false)
    if (!ok) return
    if (!item) { setTitle(''); setText('') }
    onClose?.()
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3">
      <Field label={item ? t('Title') : t('New information')} htmlFor={`own-title-${id}`} error={missing ? t('Enter the title and the information.') : undefined}>
        <input id={`own-title-${id}`} className={inputClass} maxLength={120} placeholder={t('Locksmith nearby')} value={title} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <Field label={t('What to tell')} htmlFor={`own-text-${id}`}>
        <textarea id={`own-text-${id}`} rows={2} maxLength={2000} className={inputClass} value={text} onChange={(e) => setText(e.target.value)} />
      </Field>
      {save.isError && <ErrorNote>{errorMessage(save.error)}</ErrorNote>}
      <div className="flex gap-2">
        <Button type="submit" disabled={save.isPending}>{item ? t('Save') : t('Add information')}</Button>
        {onClose && <Button variant="ghost" onClick={onClose}>{t('Cancel')}</Button>}
      </div>
    </form>
  )
}
