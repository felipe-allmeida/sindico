import { type ReactElement, useState } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import { useSaveTopic } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { BuildingInfo } from '../../../api/types'
import { Button } from '../../design-system/button/Button'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { StatusTag } from '../../design-system/status-tag/StatusTag'
import { Textarea } from '../../design-system/textarea/Textarea'
import { Done, useDone } from '../../design-system/done/Done'
import type { InfoTopic } from '../../../lib/infoTopics'

type TopicFormProps = {
  topic: InfoTopic
  saved?: BuildingInfo
}

/** One topic of the list: the question that guides the answer, and the answer of this building. */
export function TopicForm({ topic, saved }: TopicFormProps): ReactElement {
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
