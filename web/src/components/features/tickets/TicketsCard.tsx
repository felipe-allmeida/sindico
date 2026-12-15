import Box from '@mui/material/Box'
import type { ReactElement } from 'react'
import type { Ticket } from '../../../api/types'
import { TicketRow } from './TicketRow'

type TicketsCardProps = {
  tickets: Ticket[]
  /** The units of the person who opened each request, by the id of the person; empty for a resident. */
  places: (userId: string) => string
  team: boolean
  /** The request open beside the list, if any. */
  selectedId?: string
  /** The filter and the search of the list, kept in the address of each request. */
  search: string
  showStatus: boolean
}

/** The requests one under the other in a tight box, each row reaching its edges so the one open stands out whole. */
export function TicketsCard({ tickets, places, team, selectedId, search, showStatus }: TicketsCardProps): ReactElement {
  return (
    <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none', overflow: 'hidden', border: 1, borderColor: 'divider', borderRadius: 2, bgcolor: 'background.paper' }}>
      {tickets.map((ticket) => (
        <TicketRow key={ticket.id} ticket={ticket} place={places(ticket.openedByUserId)} team={team} to={`/tickets/${ticket.id}${search}`}
          selected={ticket.id === selectedId} showStatus={showStatus} />
      ))}
    </Box>
  )
}
