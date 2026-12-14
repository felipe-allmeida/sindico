import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import type { SurveyResult } from '../../../api/types'
import { visuallyHidden } from '../../../theme/theme'
import { averageLabel, scoreLabel, scores } from '../../../lib/labels'
import { column } from './survey'

type ResultProps = {
  answers: number
  result: SurveyResult
}

/** The result of a survey: the average, the satisfied share and how many answers each score got. */
export function Result({ answers, result }: ResultProps): ReactElement {
  const { t } = useTranslation()
  if (answers === 0) return <Typography sx={{ color: 'text.secondary' }}>{t('Nobody answered.')}</Typography>
  const most = Math.max(...result.counts)

  return (
    <Box sx={column}>
      <Typography sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 1.5, rowGap: 0.5 }}>
        <Typography component="b" variant="hero" sx={{ lineHeight: 1 }}>{averageLabel(result)}</Typography>
        <Box component="span" sx={{ color: 'text.secondary' }}>{t('out of 5, with {{count}} answers', { count: answers })}</Box>
      </Typography>
      <Typography>{t('{{percent}}% satisfied (score 4 or 5).', { percent: result.satisfiedPercent })}</Typography>
      <Box component="table" sx={{ width: '100%', maxWidth: 460, borderCollapse: 'separate', borderSpacing: '0 4px', typography: 'body2' }}>
        <Box component="caption" sx={visuallyHidden}>{t('Answers per score')}</Box>
        <tbody>
          {[...scores].reverse().map((score) => {
            const count = result.counts[score - 1] ?? 0
            return (
              <tr key={score}>
                <Box component="th" scope="row" sx={{ width: 152, whiteSpace: 'nowrap', p: 0, pr: 1.5, textAlign: 'left', fontWeight: 400, color: 'text.secondary' }}>{score} · {scoreLabel(score)}</Box>
                <Box component="td" sx={{ width: '100%', p: 0 }}>
                  <Box component="span" sx={{ display: 'block', height: 10, borderRadius: 0.75, borderTopLeftRadius: 0, borderBottomLeftRadius: 0, bgcolor: 'primary.main', width: `${most === 0 ? 0 : (count / most) * 100}%`, minWidth: count > 0 ? 4 : 0 }} />
                </Box>
                <Box component="td" sx={{ p: 0, pl: 1.5, textAlign: 'right', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{count}</Box>
              </tr>
            )
          })}
        </tbody>
      </Box>
    </Box>
  )
}
