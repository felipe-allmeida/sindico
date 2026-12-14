import type { Ticket } from '../../../api/types'
import type { ReactElement } from 'react'
import { Card } from '../../design-system/card/Card'
import { List } from '../../design-system/list/List'
import { TicketRow } from './TicketRow'

type TicketsCardProps = {
  tickets: Ticket[]
  team: boolean
  names: Map<string, string>
  unitsOf: Map<string, string[]>
}

export function TicketsCard({ tickets, team, names, unitsOf }: TicketsCardProps): ReactElement {
  return (
    <Card>
      <List dividers>
        {tickets.map((ticket) => (
          <TicketRow key={ticket.id} ticket={ticket}
            opener={team ? [names.get(ticket.openedByUserId), ...(unitsOf.get(ticket.openedByUserId) ?? [])].filter(Boolean).join(' · ') : ''} />
        ))}
      </List>
    </Card>
  )
}
