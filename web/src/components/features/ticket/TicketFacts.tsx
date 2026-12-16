import Box from '@mui/material/Box'
import type { ReactElement, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { ResponseState, Ticket, TicketStatus } from '../../../api/types'
import { whenLabel } from '../../../lib/dates'
import { categoryLabel, responseLabel, ticketStatusLabel } from '../../../lib/labels'
import { StatusTag, type Tone } from '../../design-system/status-tag/StatusTag'
import { ago } from '../tickets/ago'

/** Waiting for the team asks for attention, answered is under way, resolved is done. */
const statusTone: Record<TicketStatus, Tone> = { Open: 'wait', Answered: 'off', Resolved: 'good' }

/** The deadline still running is only said; kept is green, and missed, answered or not, is red. */
const responseColor: Record<ResponseState, string> = { Running: 'text.secondary', OnTime: 'success.main', Overdue: 'error.main', Late: 'error.main' }

export type TicketFactsProps = {
  ticket: Ticket
  /** Who opened it, in words: "You", the name for the team, or a neutral word for anyone else. */
  openedBy: ReactNode
  /** The units of the person who opened it, for the team; empty when unknown. */
  unit?: string
}

/**
 * What a request is and where it stands, in a box of short facts: the status with the answer deadline under it, the
 * unit, the category, who opened it and how long ago. An urgent request says so beside the status, with the time the
 * team was alerted once it was.
 */
export function TicketFacts({ ticket, openedBy, unit = '' }: TicketFactsProps): ReactElement {
  const { t } = useTranslation()
  const facts: [string, ReactNode][] = [
    [t('Status'), (
      <Box component="span" sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 0.5 }}>
        <Box component="span" sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
          <StatusTag tone={statusTone[ticket.status]}>{ticketStatusLabel(ticket.status)}</StatusTag>
          {ticket.urgent && <StatusTag tone="bad">{t('Urgent')}</StatusTag>}
        </Box>
        <Box component="span" sx={{ typography: 'caption', fontWeight: 600, color: responseColor[ticket.responseState] }}>{responseLabel(ticket)}</Box>
        {ticket.urgent && ticket.alertedAt && (
          <Box component="span" sx={{ typography: 'caption', color: 'text.secondary' }}>{t('Team alerted by e-mail {{when}}', { when: whenLabel(ticket.alertedAt) })}</Box>
        )}
      </Box>
    )],
    ...(unit ? [[t('Unit'), unit] as [string, ReactNode]] : []),
    [t('Category'), categoryLabel(ticket.category)],
    [t('Opened by'), openedBy],
    [t('Opened at'), <Box component="span" title={whenLabel(ticket.openedAt)}>{ago(ticket.openedAt)}</Box>],
  ]

  return (
    <Box component="dl" sx={{
      m: 0, px: 2, py: 1.5, border: 1, borderColor: 'divider', borderRadius: 1.5,
      display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(3, minmax(0, 1fr))' }, columnGap: 2, rowGap: 1.5,
    }}>
      {facts.map(([name, value]) => (
        <Box key={name} sx={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 0.25 }}>
          <Box component="dt" sx={{ typography: 'caption', color: 'text.secondary' }}>{name}</Box>
          <Box component="dd" sx={{ m: 0, typography: 'body2', fontWeight: 500, overflowWrap: 'anywhere' }}>{value}</Box>
        </Box>
      ))}
    </Box>
  )
}
