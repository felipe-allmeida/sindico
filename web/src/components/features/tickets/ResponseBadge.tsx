import type { ReactElement } from 'react'
import type { Ticket } from '../../../api/types'
import { responseLabel, responseTone } from '../../../lib/labels'
import { StatusTag } from '../../design-system/status-tag/StatusTag'

export type ResponseBadgeProps = { ticket: Ticket }

/** Where the request stands against the response deadline, always in words and never by color alone. */
export function ResponseBadge({ ticket }: ResponseBadgeProps): ReactElement {
  return (
    <StatusTag tone={responseTone(ticket.responseState)}>
      {responseLabel(ticket)}
    </StatusTag>
  )
}
