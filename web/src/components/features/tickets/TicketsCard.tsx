import Box from '@mui/material/Box'
import type { ReactElement } from 'react'
import type { TicketLine } from '../../../api/types'
import { TicketRow } from './TicketRow'

type TicketsCardProps = {
  lines: TicketLine[]
  team: boolean
  /** The request open beside the list, if any. */
  selectedId?: string
  /** The filters and the search of the list, kept in the address of each request. */
  search: string
  /** What the list is, said to a screen reader. */
  label: string
}

/** The requests one under the other, with no box around them and no line between them. */
export function TicketsCard({ lines, team, selectedId, search, label }: TicketsCardProps): ReactElement {
  return (
    <Box component="ul" aria-label={label} sx={{ m: 0, p: 0, listStyle: 'none', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 0.25 }}>
      {lines.map((line) => (
        <TicketRow key={line.ticket.id} line={line} team={team} to={`/tickets/${line.ticket.id}${search}`} selected={line.ticket.id === selectedId} />
      ))}
    </Box>
  )
}
