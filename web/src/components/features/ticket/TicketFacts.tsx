import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { ResponseState, Ticket, TicketStatus } from '../../../api/types'
import { whenLabel } from '../../../lib/dates'
import { categoryLabel, responseLabel, ticketStatusLabel } from '../../../lib/labels'
import { StatusTag, type Tone } from '../../design-system/status-tag/StatusTag'
import { ago } from '../tickets/ago'

/** Waiting for the team asks for attention, answered is under way, resolved is done. */
export const statusTone: Record<TicketStatus, Tone> = { Open: 'wait', Answered: 'off', Resolved: 'good' }

/** The deadline still running is only said; kept is green, and missed, answered or not, is red. */
export const responseColor: Record<ResponseState, string> = { Running: 'text.secondary', OnTime: 'success.main', Overdue: 'error.main', Late: 'error.main' }

export type TicketFactsProps = {
  ticket: Ticket
  /** Who opened it, in words: "You", the name for the team, or a neutral word for anyone else. */
  openedBy: string
  /** The units of the person who opened it, for the team; empty when unknown. */
  unit?: string
  /** Says the protocol at the end, where nothing else on the screen does. */
  protocol?: boolean
}

/**
 * What a request is and where it stands, in a line under its subject, for a card too narrow for the column of
 * properties: the status, the urgency and the answer deadline, always in sight, and then who opened it, the unit, the
 * category and how long ago.
 */
export function TicketFacts({ ticket, openedBy, unit = '', protocol = false }: TicketFactsProps): ReactElement {
  const { t } = useTranslation()
  const rest = [
    [openedBy, unit].filter(Boolean).join(', '),
    categoryLabel(ticket.category),
    t('Opened {{when}}', { when: ago(ticket.openedAt) }),
    ...(protocol ? [t('Protocol {{number}}', { number: ticket.number })] : []),
  ]

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 1, rowGap: 0.5 }}>
        <StatusTag tone={statusTone[ticket.status]}>{ticketStatusLabel(ticket.status)}</StatusTag>
        {ticket.urgent && <StatusTag tone="bad">{t('Urgent')}</StatusTag>}
        <Box component="span" sx={{ typography: 'caption', fontWeight: 600, color: responseColor[ticket.responseState] }}>{responseLabel(ticket)}</Box>
      </Box>
      <Typography variant="caption" title={whenLabel(ticket.openedAt)} sx={{ color: 'text.secondary', overflowWrap: 'anywhere' }}>{rest.join(' · ')}</Typography>
      {ticket.urgent && ticket.alertedAt && (
        <Typography variant="caption" sx={{ color: 'text.secondary' }}>{t('Team alerted by e-mail {{when}}', { when: whenLabel(ticket.alertedAt) })}</Typography>
      )}
    </Box>
  )
}
