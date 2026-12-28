import type { OpenedWithin, TicketCategory, TicketOrder, TicketStatus } from '../../../api/types'
import { categories as everyCategory, ticketStatuses } from '../../../lib/labels'

/** The status bar: one status, every status ("all"), or none picked yet, which lets the screen choose. */
export type StatusChoice = TicketStatus | 'all' | ''

/** What narrows and orders the list of requests, as the address keeps it. */
export type TicketFilters = {
  status: StatusChoice
  q: string
  urgent: boolean
  overdue: boolean
  categories: TicketCategory[]
  opened: OpenedWithin | ''
  sort: TicketOrder
}

export const openedChoices: OpenedWithin[] = ['Last30Days', 'Last3Months', 'ThisYear']
export const orders: TicketOrder[] = ['Priority', 'Newest', 'Oldest']

/** Reads the filters from the address; a value that does not exist counts as not given. */
export function readFilters(params: URLSearchParams): TicketFilters {
  const status = params.get('status')
  return {
    status: status === 'all' ? 'all' : ticketStatuses.find((s) => s === status) ?? '',
    q: params.get('q') ?? '',
    urgent: params.get('urgent') === '1',
    overdue: params.get('overdue') === '1',
    categories: everyCategory.filter((c) => params.getAll('category').includes(c)),
    opened: openedChoices.find((o) => o === params.get('opened')) ?? '',
    sort: orders.find((o) => o === params.get('sort')) ?? 'Priority',
  }
}

/** Writes the filters to the address, leaving out what is not picked and the order everyone starts with. */
export function writeFilters(filters: TicketFilters): URLSearchParams {
  const params = new URLSearchParams()
  if (filters.status) params.set('status', filters.status)
  if (filters.q) params.set('q', filters.q)
  if (filters.urgent) params.set('urgent', '1')
  if (filters.overdue) params.set('overdue', '1')
  for (const category of filters.categories) params.append('category', category)
  if (filters.opened) params.set('opened', filters.opened)
  if (filters.sort !== 'Priority') params.set('sort', filters.sort)
  return params
}

/** The filters as the API takes them, with the status the list really shows. */
export function apiQuery(filters: TicketFilters, status: TicketStatus | ''): string {
  const params = new URLSearchParams()
  if (status) params.set('status', status)
  if (filters.q.trim()) params.set('q', filters.q.trim())
  if (filters.urgent) params.set('urgent', 'true')
  if (filters.overdue) params.set('overdue', 'true')
  for (const category of filters.categories) params.append('category', category)
  if (filters.opened) params.set('opened', filters.opened)
  if (filters.sort !== 'Priority') params.set('sort', filters.sort)
  return params.toString()
}

/** How many filters of the menu are on; the status, the search and the order are not among them. */
export function activeCount(filters: TicketFilters): number {
  return Number(filters.urgent) + Number(filters.overdue) + filters.categories.length + Number(filters.opened !== '')
}

/** The same status, search and order, with every filter of the menu off. */
export function cleared(filters: TicketFilters): TicketFilters {
  return { ...filters, urgent: false, overdue: false, categories: [], opened: '' }
}
