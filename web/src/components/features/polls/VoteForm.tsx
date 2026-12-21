import type { FormEvent, ReactElement } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useVoteInPoll } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { Poll } from '../../../api/types'
import { Button } from '../../design-system/button/Button'
import { Done, useDone } from '../../design-system/done/Done'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { RadioGroup } from '../../design-system/radio-group/RadioGroup'
import { myChoice, votedByOthers } from './polls'

type VoteFormProps = {
  poll: Poll
}

/** The options of an open poll, one to choose, and the vote that can be changed until the poll closes. */
export function VoteForm({ poll }: VoteFormProps): ReactElement {
  const { t } = useTranslation()
  const vote = useVoteInPoll()
  const chosen = myChoice(poll)
  const [choice, setChoice] = useState(chosen ?? '')
  const [missing, setMissing] = useState(false)
  const [done, setDone] = useDone()

  function submit(event: FormEvent) {
    event.preventDefault()
    setMissing(choice === '')
    if (choice !== '') vote.mutate({ id: poll.id, optionId: choice }, { onSuccess: () => setDone(t('Vote recorded.')) })
  }

  const hints = [
    poll.counting === 'Unit' && poll.mine.length > 1 ? t('Your vote counts for your {{count}} units.', { count: poll.mine.length }) : '',
    votedByOthers(poll) ? t('Someone of your unit already voted. Your vote takes the place of theirs.') : '',
    t('The vote is secret: the team sees who voted, never what they chose. You can change it until the poll closes.'),
  ].filter(Boolean)

  return (
    <Stack component="form" onSubmit={submit} noValidate sx={{ gap: 1.5 }}>
      <RadioGroup name={`poll-${poll.id}`} label={t('Your vote')} value={choice} error={missing}
        options={poll.options.map((option) => ({ value: option.id, label: option.text }))}
        onChange={(_, value) => { setChoice(value); setMissing(false) }}
        helperText={missing ? t('Choose an option.') : hints.join(' ')} />
      {vote.isError && <ErrorNote>{errorMessage(vote.error)}</ErrorNote>}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
        <Button variant="contained" type="submit" fullWidth={false} disabled={vote.isPending}>{chosen === null ? t('Send vote') : t('Change vote')}</Button>
        {done && <Done>{done}</Done>}
      </Box>
    </Stack>
  )
}
