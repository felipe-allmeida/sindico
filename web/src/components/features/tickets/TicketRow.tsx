import type { ReactElement } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import type { Ticket } from '../../../api/types'
import { categoryLabel, ticketStatusLabel } from '../../../lib/labels'
import { ListItem } from '../../base/List'
import { Tag } from '../../base/Tag'
import { ResponseBadge } from './ResponseBadge'

export type TicketRowProps = {
  ticket: Ticket
  /** Who opened it and their units, for the team; empty for a resident, who sees only their own. */
  opener: string
}

/** One request in a list, which opens it. */
export function TicketRow({ ticket, opener }: TicketRowProps): ReactElement {
  const { t } = useTranslation()
  return (
    <ListItem>
      <Link to={`/tickets/${ticket.id}`} className="-mx-2 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-field px-2 py-1 hover:bg-accent-soft">
        <span className="min-w-0 flex-1 basis-56">
          <b className="block truncate font-semibold">{ticket.subject}</b>
          <span className="flex flex-wrap items-center gap-2 text-caption text-muted">
            <span>{t('Protocol {{number}}', { number: ticket.number })}</span>
            <Tag>{categoryLabel(ticket.category)}</Tag>
            {opener && <span>{opener}</span>}
          </span>
        </span>
        <span className="text-small text-muted">{ticketStatusLabel(ticket.status)}</span>
        <ResponseBadge ticket={ticket} />
      </Link>
    </ListItem>
  )
}
