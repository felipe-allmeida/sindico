import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import type { ChatTopic, ConversationSummary } from '../../../api/types'
import type { ChartTone } from '../../../theme/theme'
import { Card } from '../../design-system/card/Card'
import { PieChart } from '../../design-system/pie-chart/PieChart'
import { Skeleton } from '../../design-system/skeleton/Skeleton'

type AssistantCardProps = {
  /** How the assistant was used in the period; nothing while it is on its way. */
  summary: ConversationSummary | undefined
}

type Part = { id: string; label: string; value: number; tone: ChartTone }

/** The share of the asks the assistant answered without the team, rounded as every share of the screen. */
export const answeredPercent = (summary: Pick<ConversationSummary, 'answered' | 'asks'>): number | null =>
  summary.asks ? Math.round((summary.answered * 100) / summary.asks) : null

const topicTone: Record<ChatTopic, ChartTone> = { BuildingQuestion: 'blue', Booking: 'teal', DocumentsAndNotices: 'purple', Other: 'sky' }

/**
 * What became of each ask made to the assistant in the period, each counted once by how it ended: what it answered
 * alone, by subject, and what it did not. It says "answered", since the system cannot tell whether the person was
 * satisfied. An ask from before the subject was recorded shows as "Other".
 */
export function AssistantCard({ summary }: AssistantCardProps): ReactElement {
  const { t } = useTranslation()
  const topicLabel: Record<ChatTopic, string> = {
    BuildingQuestion: t('Questions about the building'), Booking: t('Bookings'), DocumentsAndNotices: t('Documents and notices'), Other: t('Other subjects'),
  }
  const percent = summary ? answeredPercent(summary) : null
  const alone: Part[] = (summary?.answeredByTopic ?? [])
    .filter(({ topic, count }) => topic !== 'Other' || count > 0)
    .map(({ topic, count }) => ({ id: topic, label: topicLabel[topic], value: count, tone: topicTone[topic] }))
  const not: Part[] = summary ? [
    { id: 'request', label: t('Became a request'), value: summary.requestsOpened, tone: 'orange' },
    { id: 'none', label: t('No answer'), value: summary.noAnswer, tone: 'grey' },
  ] : []
  const group = (name: string, total: number, parts: Part[]) => (
    <Box component="tbody">
      <Box component="tr">
        <Typography component="th" scope="rowgroup" variant="body2" sx={{ pt: 1, pb: 0.5, textAlign: 'left', fontWeight: 600, borderBottom: 1, borderColor: 'divider' }}>{name}</Typography>
        <Typography component="td" variant="body2" sx={{ pt: 1, pb: 0.5, textAlign: 'right', fontWeight: 600, fontVariantNumeric: 'tabular-nums', borderBottom: 1, borderColor: 'divider' }}>{total}</Typography>
      </Box>
      {parts.map((part) => (
        <Box component="tr" key={part.id}>
          <Typography component="th" scope="row" variant="body2" sx={{ py: 0.5, textAlign: 'left', fontWeight: 400 }}>
            <Box component="span" aria-hidden sx={{ display: 'inline-block', width: 10, height: 10, mr: 1, borderRadius: 0.75, bgcolor: `chart.${part.tone}` }} />
            {part.label}
          </Typography>
          <Typography component="td" variant="body2" sx={{ py: 0.5, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{part.value}</Typography>
        </Box>
      ))}
    </Box>
  )

  return (
    <Card title={t('What the assistant settled')} action={{ label: t('See conversations'), to: '/conversations' }}>
      {!summary && <Skeleton rows={3} />}
      {summary && percent === null && <Typography sx={{ color: 'text.secondary' }}>{t('Nobody asked the assistant anything in this period.')}</Typography>}
      {summary && percent !== null && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 2.5 }}>
          <Box sx={{ flex: '1 1 180px', minWidth: 0 }}>
            <PieChart compact height={190} title={t('Asks to the assistant by how they ended')} categoryLabel={t('How it ended')} valueLabel={t('Asks')}
              center={{ value: `${percent}%`, label: t('without the team') }}
              data={[...alone, ...not].filter((part) => part.value > 0)} />
          </Box>
          <Box component="table" sx={{ flex: '1 1 220px', minWidth: 0, borderCollapse: 'collapse' }}>
            <Box component="caption" sx={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' }}>{t('What the assistant answered alone and what it did not')}</Box>
            {group(t('Answered alone'), summary.answered, alone)}
            {group(t('Did not answer'), summary.requestsOpened + summary.noAnswer, not)}
          </Box>
        </Box>
      )}
    </Card>
  )
}
