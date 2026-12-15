import Box from '@mui/material/Box'
import type { ReactElement, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { Ticket, TicketStatus } from '../../../api/types'
import { whenLabel } from '../../../lib/dates'
import { categoryLabel, ticketStatusLabel } from '../../../lib/labels'
import { StatusTag, type Tone } from '../../design-system/status-tag/StatusTag'
import { ResponseBadge } from '../tickets/ResponseBadge'

/** Waiting for the team asks for attention, answered is under way, resolved is done. */
const statusTone: Record<TicketStatus, Tone> = { Open: 'wait', Answered: 'off', Resolved: 'good' }

export type TicketFactsProps = {
  ticket: Ticket
  /** Who opened it, in words: "You", the name and units for the team, or a neutral word for anyone else. */
  openedBy: ReactNode
}

/** What a request is and where it stands, in short lines of a name and a value. */
export function TicketFacts({ ticket, openedBy }: TicketFactsProps): ReactElement {
  const { t } = useTranslation()
  const facts: [string, ReactNode][] = [
    [t('Status'), <StatusTag tone={statusTone[ticket.status]}>{ticketStatusLabel(ticket.status)}</StatusTag>],
    [t('Answer deadline'), <ResponseBadge ticket={ticket} />],
    [t('Category'), categoryLabel(ticket.category)],
    [t('Opened by'), openedBy],
    [t('Opened at'), whenLabel(ticket.openedAt)],
  ]
  if (ticket.status === 'Resolved' && ticket.resolvedAt) facts.push([t('Resolved'), whenLabel(ticket.resolvedAt)])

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
