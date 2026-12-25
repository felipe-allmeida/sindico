import type { ReactElement } from 'react'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import type { Poll } from '../../../api/types'
import { Card } from '../../design-system/card/Card'
import { Column } from '../../design-system/column/Column'
import { Row } from '../../design-system/row/Row'
import { StatusTag } from '../../design-system/status-tag/StatusTag'
import { closingLabel, myChoice, rulesLabel } from './polls'
import { PollResult } from './PollResult'
import { TeamPanel } from './TeamPanel'
import { VoteForm } from './VoteForm'

type PollCardProps = {
  poll: Poll
  /** Whether the reader runs the poll: sees who voted, moves the last day and closes it. */
  team: boolean
}

/**
 * One poll: the question, how it counts and until when, the vote of the reader while it is open, the count that can
 * be shown and, to the team, who voted and the controls of the poll.
 */
export function PollCard({ poll, team }: PollCardProps): ReactElement {
  const { t } = useTranslation()
  const chosen = poll.options.find((option) => option.id === myChoice(poll))

  return (
    <Card title={poll.question} divider
      action={poll.isOpen ? <StatusTag tone="good">{t('Voting open')}</StatusTag> : <StatusTag tone="off">{t('Voting closed')}</StatusTag>}>
      <Stack component="article" sx={{ gap: 2 }}>
        {poll.explanation && <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{poll.explanation}</Typography>}
        <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>{[...rulesLabel(poll), closingLabel(poll)].join(' · ')}</Typography>

        {poll.isOpen && poll.mine.length > 0 && <VoteForm poll={poll} />}
        {poll.isOpen && poll.mine.length === 0 && !team && (
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {poll.ownersOnly ? t('Only the owners of the units vote in this poll.') : t('Only people linked to a unit vote in this poll.')}
          </Typography>
        )}
        {!poll.isOpen && chosen && <Typography variant="body2">{t('Your vote: {{option}}.', { option: chosen.text })}</Typography>}

        <Row autoColumns={{ minWidth: 420 }} alignItems="flex-start">
          <Column><PollResult poll={poll} /></Column>
          {team && <Column><TeamPanel poll={poll} /></Column>}
        </Row>
      </Stack>
    </Card>
  )
}
