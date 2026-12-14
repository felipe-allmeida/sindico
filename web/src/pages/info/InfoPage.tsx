import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { Theme } from '@mui/material/styles'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useInfo, useRemoveInfo, useSaveInfo, useSaveTopic } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission, type BuildingInfo } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { Button } from '../../components/design-system/button/Button'
import { Card } from '../../components/design-system/card/Card'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Field } from '../../components/design-system/field/Field'
import { Loading } from '../../components/design-system/loading/Loading'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { List } from '../../components/design-system/list/List'
import { ListItem } from '../../components/design-system/list-item/ListItem'
import { StatusTag } from '../../components/design-system/status-tag/StatusTag'
import { Textarea } from '../../components/design-system/textarea/Textarea'
import { Input } from '../../components/design-system/input/Input'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { Page } from '../../components/design-system/page/Page'
import { Confirm } from '../../components/design-system/confirm/Confirm'
import { Done, useDone } from '../../components/design-system/done/Done'
import { infoTopics, type InfoTopic } from '../../lib/infoTopics'

const groups = [...new Set(infoTopics.map((topic) => topic.group))]
// Columns the cards flow into, so a short card leaves no hole beside a tall one.
const columns = { columns: '420px', columnGap: 1.5, '& > *': { mb: 1.5, breakInside: 'avoid' } } as const
/** A heading the size of the text around it, in the font of the headings. */
const smallHeading = { fontWeight: 600, fontFamily: (theme: Theme) => theme.typography.title.fontFamily } as const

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
    <Page>
      <PageHeader title={t('Building information')} description={t('What residents ask most about the building. The WhatsApp assistant answers from what is written here.')} />

      {info.isPending && <Loading />}
      {info.isError && <ErrorNote>{errorMessage(info.error)}</ErrorNote>}

      {info.data && writes && (
        <Stack sx={{ gap: 0.75 }}>
          <Typography sx={{ fontWeight: 600 }}>{t('{{filled}} of {{total}} topics filled in', { filled, total: infoTopics.length })}</Typography>
          <Box role="progressbar" aria-valuemin={0} aria-valuemax={infoTopics.length} aria-valuenow={filled} aria-label={t('Topics filled in')}
            sx={{ height: 8, overflow: 'hidden', borderRadius: 999, bgcolor: 'divider' }}>
            <Box sx={{ height: '100%', borderRadius: 999, bgcolor: 'success.main', width: `${(filled / infoTopics.length) * 100}%` }} />
          </Box>
        </Stack>
      )}

      {info.data && !writes && items.length === 0 && <EmptyState>{t('Nothing was registered about the building yet.')}</EmptyState>}

      {info.data && (
        <Box sx={columns}>
          {groups.map((group) => {
            const topics = infoTopics.filter((topic) => topic.group === group && (writes || byTopic.has(topic.key)))
            if (topics.length === 0) return null
            return (
              <div key={group}><Card title={t(group)}>
                <List dividers>
                  {topics.map((topic) => (
                    <ListItem key={topic.key}><Box>
                      {writes ? <TopicForm topic={topic} saved={byTopic.get(topic.key)} /> : <Shown title={t(topic.title)} text={byTopic.get(topic.key)?.text ?? ''} />}
                    </Box></ListItem>
                  ))}
                </List>
              </Card></div>
            )
          })}

          {(writes || own.length > 0) && (
            <div><Card title={t('Only in this building')}>
              {writes && <Typography variant="body2" sx={{ mb: 1.5, color: 'text.secondary' }}>{t('Anything else residents ask that is not in the list.')}</Typography>}
              <List dividers>
                {own.map((item) => (
                  <ListItem key={item.id}><Box>
                    {writes ? <OwnItem item={item} /> : <Shown title={item.title} text={item.text} />}
                  </Box></ListItem>
                ))}
                {writes && <ListItem><OwnForm /></ListItem>}
              </List>
            </Card></div>
          )}
        </Box>
      )}
    </Page>
  )
}

function Shown({ title, text }: { title: string; text: string }) {
  return (
    <>
      <Typography component="h3" sx={smallHeading}>{title}</Typography>
      <Typography sx={{ whiteSpace: 'pre-line' }}>{text}</Typography>
    </>
  )
}

/** One topic of the list: the question that guides the answer, and the answer of this building. */
function TopicForm({ topic, saved }: { topic: InfoTopic; saved?: BuildingInfo }) {
  const { t } = useTranslation()
  const save = useSaveTopic()
  const [text, setText] = useState(saved?.text ?? '')
  const [done, setDone] = useDone()
  const changed = text.trim() !== (saved?.text ?? '')
  const id = `info-${topic.key}`

  return (
    <Stack component="form" noValidate sx={{ gap: 1 }}
      onSubmit={(event) => { event.preventDefault(); save.mutate({ topic: topic.key, title: t(topic.title), text }, { onSuccess: () => setDone(t('Saved')) }) }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
        <Typography component="label" htmlFor={id} sx={{ fontWeight: 600 }}>{t(topic.title)}</Typography>
        <StatusTag tone={saved ? 'good' : 'wait'}>
          {saved ? t('Filled in') : t('To fill in')}
        </StatusTag>
      </Box>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t(topic.question)}</Typography>
      <Textarea id={id} rows={2} maxLength={2000} placeholder={t(topic.example)} value={text} onChange={(e) => setText(e.target.value)} />
      {save.isError && <ErrorNote>{errorMessage(save.error)}</ErrorNote>}
      {changed && (
        <Box>
          <Button variant="contained" type="submit" fullWidth={false} disabled={save.isPending} aria-label={t('Save {{title}}', { title: t(topic.title) })}>
            {save.isPending ? t('Sending…') : t('Save')}
          </Button>
        </Box>
      )}
      {!changed && done && <Done>{done}</Done>}
    </Stack>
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
      <Box sx={{ mt: 1, display: 'flex', flexWrap: 'wrap', columnGap: 2, rowGap: 0.5 }}>
        <Link component="button" type="button" variant="body2" onClick={() => setEditing(true)} aria-label={t('Edit {{name}}', { name: item.title })}
          sx={{ color: 'text.secondary', textUnderlineOffset: 4 }}>{t('Edit')}</Link>
        <Confirm as="link" label={t('Remove')} name={t('Remove {{title}}', { title: item.title })}
          question={t('The assistant will stop answering with it.')} yes={t('Yes, remove it')}
          pending={remove.isPending} onConfirm={() => remove.mutate(item.id)} />
      </Box>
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
    <Stack component="form" onSubmit={submit} noValidate sx={{ gap: 1.5 }}>
      <Field label={item ? t('Title') : t('New information')} htmlFor={`own-title-${id}`} error={missing ? t('Enter the title and the information.') : undefined}>
        <Input id={`own-title-${id}`} maxLength={120} placeholder={t('Locksmith nearby')} value={title} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <Field label={t('What to tell')} htmlFor={`own-text-${id}`}>
        <Textarea id={`own-text-${id}`} rows={2} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} />
      </Field>
      {save.isError && <ErrorNote>{errorMessage(save.error)}</ErrorNote>}
      <Box sx={{ display: 'flex', gap: 1 }}>
        <Button variant="contained" type="submit" fullWidth={false} disabled={save.isPending}>{item ? t('Save') : t('Add information')}</Button>
        {onClose && <Button variant="outlined" color="inherit" onClick={onClose}>{t('Cancel')}</Button>}
      </Box>
    </Stack>
  )
}
