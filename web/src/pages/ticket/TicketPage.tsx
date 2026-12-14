import type { ReactElement } from 'react'
import { useParams } from 'react-router'
import { TicketsScreen } from '../../components/features/tickets/TicketsScreen'

/** One request: alone on a phone, and beside the list of requests on a wide screen. */
export function TicketPage(): ReactElement {
  const { id = '' } = useParams()
  return <TicketsScreen selectedId={id} />
}
