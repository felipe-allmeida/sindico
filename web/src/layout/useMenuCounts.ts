import { useObligations, useReservations, useTickets } from '../api/queries'
import { Permission } from '../api/types'
import { useCurrentUser } from '../app/session/me'

/** A number beside an entry of the menu; hot when it is late and asks for action now. */
export interface MenuCount {
  count: number
  hot: boolean
}

/**
 * What waits in each screen, by its address, for the numbers beside the menu: requests nobody answered yet, bookings
 * waiting for a yes or no, and deadlines of the building that are near, past or still to be dated.
 * @remarks The lists are the ones the screens load, so the numbers cost no request of their own once a screen was opened.
 */
export function useMenuCounts(): Record<string, MenuCount> {
  const me = useCurrentUser()
  const team = me.can(Permission.TicketsHandle)
  const tickets = useTickets('Open')
  const reservations = useReservations()
  const obligations = useObligations(me.can(Permission.BuildingWrite))

  const counts: Record<string, MenuCount> = {}
  const open = tickets.data ?? []
  if (open.length > 0) counts['/tickets'] = { count: open.length, hot: team && open.some((ticket) => ticket.responseState === 'Overdue') }

  if (me.can(Permission.BuildingWrite)) {
    const waiting = (reservations.data ?? []).filter((reservation) => reservation.status === 'Pending').length
    if (waiting > 0) counts['/reservations'] = { count: waiting, hot: false }
    const deadlines = obligations.data ? obligations.data.overdue + obligations.data.dueSoon + obligations.data.pending : 0
    if (deadlines > 0) counts['/commitments'] = { count: deadlines, hot: (obligations.data?.overdue ?? 0) > 0 }
  }
  return counts
}
