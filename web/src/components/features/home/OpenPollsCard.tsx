import type { ReactElement } from 'react'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import type { Poll } from '../../../api/types'
import { Card } from '../../design-system/card/Card'
import { List } from '../../design-system/list/List'
import { ListItem } from '../../design-system/list-item/ListItem'
import { closingLabel, turnoutLabel, waitsForVote } from '../polls/polls'

type OpenPollsCardProps = {
  /** The open polls. */
  polls: Poll[]
  /** Whether the reader runs the polls, who follows how many voted instead of their own vote. */
  team: boolean
}

/** The polls open now, each with until when it takes votes and, to a resident, whether their vote is missing. */
export function OpenPollsCard({ polls, team }: OpenPollsCardProps): ReactElement {
  const { t } = useTranslation()
  const status = (poll: Poll) => {
    if (team) return turnoutLabel(poll)
    if (waitsForVote(poll)) return t('Waiting for your vote')
    return poll.mine.length > 0 ? t('You voted') : ''
  }

  return (
    <Card title={polls.length === 1 ? t('Poll open') : t('Polls open')} highlight={!team && polls.some(waitsForVote)}
      action={{ label: team ? t('See polls') : t('Vote'), to: '/polls' }}>
      <List dividers>
        {polls.map((poll) => (
          <ListItem key={poll.id}>
            <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{poll.question}</Typography>
            <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>{[closingLabel(poll), status(poll)].filter(Boolean).join(' · ')}</Typography>
          </ListItem>
        ))}
      </List>
    </Card>
  )
}
