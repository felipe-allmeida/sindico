import type { Ticket } from '../../../api/types'
import type { ReactElement } from 'react'
import { Card } from '../../design-system/card/Card'
import { List } from '../../design-system/list/List'
import { TicketRow } from './TicketRow'

type TicketsCardProps = {
  tickets: Ticket[]
  /** Who opened each request and their units, by the id of the person; empty for a resident. */
  openers: (userId: string) => string
  /** The request open beside the list, if any. */
  selectedId?: string
  /** The filter and the search of the list, kept in the address of each request. */
  search: string
  showStatus: boolean
}

export function TicketsCard({ tickets, openers, selectedId, search, showStatus }: TicketsCardProps): ReactElement {
  return (
    <Card>
      <List dividers>
        {tickets.map((ticket) => (
          <TicketRow key={ticket.id} ticket={ticket} opener={openers(ticket.openedByUserId)} to={`/tickets/${ticket.id}${search}`}
            selected={ticket.id === selectedId} showStatus={showStatus} />
        ))}
      </List>
    </Card>
  )
}
