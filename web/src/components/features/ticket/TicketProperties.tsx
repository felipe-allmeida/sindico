import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import type { ReactElement, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { Ticket, TicketEvent } from '../../../api/types'
import { whenLabel } from '../../../lib/dates'
import { categoryLabel, responseLabel, ticketStatusLabel } from '../../../lib/labels'
import { StatusTag } from '../../design-system/status-tag/StatusTag'
import { Timeline } from '../../design-system/timeline/Timeline'
import { timelineItems } from './conversation'
import { responseColor, statusTone } from './TicketFacts'

export type TicketPropertiesProps = {
  ticket: Ticket
  /** Who opened it, in words: "You", the name for the team, or a neutral word for anyone else. */
  openedBy: string
  /** The units of the person who opened it, for the team; empty when unknown. */
  unit?: string
  /** What happened to the request, which only the team receives; without it the dates are said instead. */
  events?: TicketEvent[] | null
  /** Marks or unmarks the urgency; only the team has it, and not in a request already closed. */
  onUrgent?: (urgent: boolean) => void
  /** The urgency is being saved. */
  pending?: boolean
  /** The level of the headings of the column, under the subject of the request. */
  heading: 'h3' | 'h4'
}

const title = { typography: 'body2', fontWeight: 600 } as const

function Rows({ rows }: { rows: [string, ReactNode][] }): ReactElement {
  return (
    <Box component="dl" sx={{ m: 0, display: 'grid', gridTemplateColumns: '78px minmax(0, 1fr)', columnGap: 1, rowGap: 1.25, alignItems: 'baseline' }}>
      {rows.map(([name, value]) => (
        <Box key={name} sx={{ display: 'contents' }}>
          <Box component="dt" sx={{ typography: 'caption', fontWeight: 600, color: 'text.secondary' }}>{name}</Box>
          <Box component="dd" sx={{ m: 0, minWidth: 0, typography: 'body2', overflowWrap: 'anywhere' }}>{value}</Box>
        </Box>
      ))}
    </Box>
  )
}

/**
 * The properties of a request in a column beside its conversation: where it stands, the answer deadline, the urgency,
 * which the team changes right there with one click, and the category; then who opened it; and, at the end, what
 * happened to it from the oldest event to the newest, for the team. Anyone else reads when it was opened and closed.
 * The deadline and the times are only read: the server stamps them.
 */
export function TicketProperties({ ticket, openedBy, unit = '', events, onUrgent, pending = false, heading }: TicketPropertiesProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <Typography component={heading} sx={title}>{t('Properties')}</Typography>
      <Rows rows={[
        [t('Status'), <StatusTag tone={statusTone[ticket.status]}>{ticketStatusLabel(ticket.status)}</StatusTag>],
        [t('Deadline'), <Box component="span" sx={{ fontWeight: 600, color: responseColor[ticket.responseState] }}>{responseLabel(ticket)}</Box>],
        [t('Urgency'), (
          <Box component="span" sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 0.5 }}>
            <Box component="span" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 1, rowGap: 0.5, width: 1 }}>
              {ticket.urgent ? <StatusTag tone="bad">{t('Urgent')}</StatusTag> : <Box component="span" sx={{ color: 'text.secondary' }}>{t('Not urgent')}</Box>}
              {onUrgent && (
                <Link component="button" type="button" disabled={pending} onClick={() => onUrgent(!ticket.urgent)}
                  aria-label={ticket.urgent ? t('Remove the urgency') : t('Mark as urgent')}
                  sx={{ typography: 'body2', fontWeight: 600, textUnderlineOffset: 4, '&:disabled': { opacity: 0.6 } }}>
                  {ticket.urgent ? t('Unmark') : t('Mark')}
                </Link>
              )}
            </Box>
            {ticket.urgent && ticket.alertedAt && (
              <Box component="span" sx={{ typography: 'caption', color: 'text.secondary' }}>{t('Team alerted by e-mail {{when}}', { when: whenLabel(ticket.alertedAt) })}</Box>
            )}
          </Box>
        )],
        [t('Category'), categoryLabel(ticket.category)],
      ]} />

      <Typography component={heading} sx={{ ...title, mt: 1 }}>{t('Who opened it')}</Typography>
      <Rows rows={[
        [t('Name'), openedBy],
        ...(unit ? [[t('Unit'), unit] as [string, ReactNode]] : []),
        ...(events ? [] : [
          [t('Opened at'), whenLabel(ticket.openedAt)] as [string, ReactNode],
          ...(ticket.resolvedAt ? [[t('It was closed'), whenLabel(ticket.resolvedAt)] as [string, ReactNode]] : []),
        ]),
      ]} />

      {events && events.length > 0 && (
        <>
          <Typography component={heading} sx={{ ...title, mt: 1 }}>{t('Progress')}</Typography>
          <Timeline label={t('Progress')} items={timelineItems(events)} />
        </>
      )}
    </Box>
  )
}
