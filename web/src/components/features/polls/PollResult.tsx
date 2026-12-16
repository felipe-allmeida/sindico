import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import type { Poll } from '../../../api/types'
import { LinearProgress } from '../../design-system/linear-progress/LinearProgress'
import { percentOf } from './polls'

type PollResultProps = {
  poll: Poll
}

/**
 * The count of a poll, option by option. While the poll is open it is the partial count, which moves five people at a
 * time; nothing is shown before five people voted, so nobody finds a vote by watching the count.
 */
export function PollResult({ poll }: PollResultProps): ReactElement {
  const { t } = useTranslation()
  if (!poll.result) {
    return (
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        {poll.isOpen
          ? t('The partial result appears once 5 people have voted.')
          : t('Fewer than 5 people voted, so the result is not shown: it would give away their votes.')}
      </Typography>
    )
  }

  const { counts, votes, partial } = poll.result
  return (
    <Stack component="section" aria-label={partial ? t('Partial result') : t('Result')} sx={{ gap: 1.5 }}>
      <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>
        {partial
          ? t('Partial result, with {{count}} votes. It moves every 5 people, to keep the vote secret.', { count: votes })
          : t('Final result, with {{count}} votes.', { count: votes })}
      </Typography>
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        {poll.options.map((option, index) => {
          const count = counts[index] ?? 0
          const percent = percentOf(count, votes)
          return (
            <Box component="li" key={option.id} sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 1.5 }}>
                <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{option.text}</Typography>
                <Typography variant="body2" sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
                  {t('{{percent}}% · {{count}} votes', { percent, count })}
                </Typography>
              </Box>
              <LinearProgress variant="determinate" value={percent} label={t('{{option}}: {{percent}}%', { option: option.text, percent })} />
            </Box>
          )
        })}
      </Box>
    </Stack>
  )
}
