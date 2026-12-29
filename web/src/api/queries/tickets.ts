// The requests: the list, one request, its messages and how the response commitment was kept.
import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../client'
import type { DayRange, Ticket, TicketCategory, TicketDetails, TicketOverview, TicketPage, TicketStatus, TicketSummary } from '../types'
import { everyMinute, keys, between } from './shared'

export function useTickets(status: TicketStatus | '') {
  return useQuery({
    queryKey: [...keys.tickets, 'list', status],
    queryFn: () => api<Ticket[]>(status ? `/tickets?status=${status}` : '/tickets'),
    refetchInterval: everyMinute,
  })
}

/**
 * The list of requests a stretch at a time, as the server filters, searches and orders it.
 * @param query The filters as the address of the API takes them, without the place to continue from.
 */
export function useTicketList(query: string, enabled = true) {
  return useInfiniteQuery({
    enabled,
    queryKey: [...keys.tickets, 'search', query],
    queryFn: ({ pageParam }) => api<TicketPage>(`/tickets/search${withAfter(query, pageParam)}`),
    initialPageParam: null as number | null,
    getNextPageParam: (last) => last.next,
    refetchInterval: everyMinute,
    placeholderData: keepPreviousData,
  })
}

/** The address of one stretch: the filters, and the protocol number the stretch comes after. */
export function withAfter(query: string, after: number | null): string {
  const all = [query, after === null ? '' : `after=${after}`].filter(Boolean).join('&')
  return all ? `?${all}` : ''
}

export function useTicket(id: string) {
  return useQuery({ queryKey: [...keys.tickets, 'one', id], queryFn: () => api<TicketDetails>(`/tickets/${id}`), refetchInterval: everyMinute })
}

/** How the response commitment was kept in a month; without a month, the current one. */
export function useTicketSummary(month = '', enabled = true) {
  return useQuery({
    enabled,
    queryKey: [...keys.tickets, 'summary', month],
    queryFn: () => api<TicketSummary>(month ? `/tickets/summary?month=${month}` : '/tickets/summary'),
    refetchInterval: everyMinute,
  })
}

/** How the response commitment was kept for the requests opened between two dates, with the period before. */
export function useTicketSummaryBetween(range: DayRange, enabled = true) {
  return useQuery({
    enabled,
    queryKey: [...keys.tickets, 'summary', range.from, range.to],
    queryFn: () => api<TicketSummary>(`/tickets/summary?${between(range)}`),
    refetchInterval: everyMinute,
  })
}

/** Every change to a request invalidates the list, the request and the summary. */
function useRefreshTickets() {
  const client = useQueryClient()
  return () => void client.invalidateQueries({ queryKey: keys.tickets })
}

export function useOpenTicket() {
  const onSuccess = useRefreshTickets()
  return useMutation({
    mutationFn: (body: { subject: string; category: TicketCategory; body: string }) =>
      api<{ id: string; responseDueAt: string }>('/tickets', { method: 'POST', body }),
    onSuccess,
  })
}

export function usePostMessage(id: string) {
  const onSuccess = useRefreshTickets()
  return useMutation({ mutationFn: (body: string) => api<Ticket>(`/tickets/${id}/messages`, { method: 'POST', body: { body } }), onSuccess })
}

export function useResolveTicket(id: string) {
  const onSuccess = useRefreshTickets()
  return useMutation({ mutationFn: () => api<Ticket>(`/tickets/${id}/resolve`, { method: 'PUT' }), onSuccess })
}

/** Marks or unmarks a request as urgent, by the team. */
export function useMarkUrgent(id: string) {
  const onSuccess = useRefreshTickets()
  return useMutation({ mutationFn: (urgent: boolean) => api<Ticket>(`/tickets/${id}/urgent`, { method: 'PUT', body: { urgent } }), onSuccess })
}

/** What the team has to look at, with the requests of a period; without dates, of the last 30 days. */
export function useTicketOverview(range: DayRange | null = null, enabled = true) {
  return useQuery({
    enabled,
    queryKey: [...keys.tickets, 'overview', range?.from ?? '', range?.to ?? ''],
    queryFn: () => api<TicketOverview>(range ? `/tickets/overview?${between(range)}` : '/tickets/overview'),
    refetchInterval: everyMinute,
  })
}
