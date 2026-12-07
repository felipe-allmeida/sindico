import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, upload } from './client'
import type { Dashboard, Entry, EntryCategory, Procurement, Statement, StoredFile, Me, Member, MyUnit, ResidentKind, Role, Ticket, TicketCategory, TicketDetails, TicketStatus, TicketSummary, Unit } from './types'

// The panel reloads data every minute; there are no live updates.
const everyMinute = 60_000

export const keys = {
  me: ['me'] as const,
  dashboard: ['dashboard'] as const,
  units: ['units'] as const,
  myUnits: ['my-units'] as const,
  members: ['members'] as const,
  tickets: ['tickets'] as const,
  finance: ['finance'] as const,
}

export function useMe(enabled = true) {
  return useQuery({ queryKey: keys.me, queryFn: () => api<Me>('/me'), enabled, staleTime: 5 * everyMinute })
}

export function useDashboard(enabled: boolean) {
  return useQuery({ queryKey: keys.dashboard, queryFn: () => api<Dashboard>('/dashboard'), enabled, refetchInterval: everyMinute })
}

export function useUnits(enabled = true) {
  return useQuery({ queryKey: keys.units, queryFn: () => api<Unit[]>('/units'), enabled, refetchInterval: everyMinute })
}

export function useMyUnits() {
  return useQuery({ queryKey: keys.myUnits, queryFn: () => api<MyUnit[]>('/my/units') })
}

export function useMembers(enabled = true) {
  return useQuery({ queryKey: keys.members, queryFn: () => api<Member[]>('/members'), enabled, refetchInterval: everyMinute })
}

/** Every change to units or people invalidates the lists and the home screen. */
function useRefresh() {
  const client = useQueryClient()
  return () => {
    for (const queryKey of [keys.units, keys.members, keys.dashboard, keys.myUnits]) void client.invalidateQueries({ queryKey })
  }
}

export function useCreateUnits() {
  const onSuccess = useRefresh()
  return useMutation({
    mutationFn: (body: { block: string; numbers: string[] }) =>
      api<{ created: number; alreadyExisting: number }>('/units', { method: 'POST', body }),
    onSuccess,
  })
}

export function useAssignResident() {
  const onSuccess = useRefresh()
  return useMutation({
    mutationFn: (link: { unitId: string; userId: string; kind: ResidentKind }) =>
      api<void>(`/units/${link.unitId}/residents/${link.userId}`, { method: 'PUT', body: { kind: link.kind } }),
    onSuccess,
  })
}

export function useRemoveResident() {
  const onSuccess = useRefresh()
  return useMutation({
    mutationFn: (link: { unitId: string; userId: string }) =>
      api<void>(`/units/${link.unitId}/residents/${link.userId}`, { method: 'DELETE' }),
    onSuccess,
  })
}

export function useAddMember() {
  const onSuccess = useRefresh()
  return useMutation({
    mutationFn: (body: { name: string; email: string; role: Role }) =>
      api<{ userId: string; role: Role }>('/members', { method: 'POST', body }),
    onSuccess,
  })
}

export function useTickets(status: TicketStatus | '') {
  return useQuery({
    queryKey: [...keys.tickets, 'list', status],
    queryFn: () => api<Ticket[]>(status ? `/tickets?status=${status}` : '/tickets'),
    refetchInterval: everyMinute,
  })
}

export function useTicket(id: string) {
  return useQuery({ queryKey: [...keys.tickets, 'one', id], queryFn: () => api<TicketDetails>(`/tickets/${id}`), refetchInterval: everyMinute })
}

export function useTicketSummary() {
  return useQuery({ queryKey: [...keys.tickets, 'summary'], queryFn: () => api<TicketSummary>('/tickets/summary'), refetchInterval: everyMinute })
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

export function useStatement(month: string, enabled = true) {
  return useQuery({
    queryKey: [...keys.finance, 'statement', month],
    queryFn: () => api<Statement>(month ? `/finance/statement?month=${month}` : '/finance/statement'),
    enabled,
    refetchInterval: everyMinute,
  })
}

export function useProcurements() {
  return useQuery({ queryKey: [...keys.finance, 'procurements'], queryFn: () => api<Procurement[]>('/finance/procurements'), refetchInterval: everyMinute })
}

export function useProcurement(id: string) {
  return useQuery({ queryKey: [...keys.finance, 'procurement', id], queryFn: () => api<Procurement>(`/finance/procurements/${id}`), refetchInterval: everyMinute })
}

/** Every change to the accounts invalidates the statements and the hirings. */
function useRefreshFinance() {
  const client = useQueryClient()
  return () => void client.invalidateQueries({ queryKey: keys.finance })
}

/** Sends the file first, when there is one, and returns its id to link to an entry or a quote. */
async function fileIdOf(file: File | null): Promise<string | null> {
  return file ? (await upload<StoredFile>('/finance/files', file)).id : null
}

export interface NewEntry {
  date: string
  description: string
  category: EntryCategory
  amountCents: number
  supplier: string
  receipt: File | null
}

export function useRecordEntry() {
  const onSuccess = useRefreshFinance()
  return useMutation({
    mutationFn: async ({ receipt, ...entry }: NewEntry) =>
      api<Entry>('/finance/entries', { method: 'POST', body: { ...entry, receiptFileId: await fileIdOf(receipt) } }),
    onSuccess,
  })
}

export function useVoidEntry() {
  const onSuccess = useRefreshFinance()
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => api<Entry>(`/finance/entries/${id}/void`, { method: 'PUT', body: { reason } }),
    onSuccess,
  })
}

export function useAttachReceipt() {
  const onSuccess = useRefreshFinance()
  return useMutation({
    mutationFn: async ({ id, file }: { id: string; file: File }) =>
      api<Entry>(`/finance/entries/${id}/receipt`, { method: 'PUT', body: { fileId: await fileIdOf(file) } }),
    onSuccess,
  })
}

export function useCreateProcurement() {
  const onSuccess = useRefreshFinance()
  return useMutation({
    mutationFn: (body: { title: string; description: string }) => api<Procurement>('/finance/procurements', { method: 'POST', body }),
    onSuccess,
  })
}

export function useAddQuote(id: string) {
  const onSuccess = useRefreshFinance()
  return useMutation({
    mutationFn: async ({ file, ...quote }: { supplier: string; amountCents: number; notes: string; file: File | null }) =>
      api<Procurement>(`/finance/procurements/${id}/quotes`, { method: 'POST', body: { ...quote, fileId: await fileIdOf(file) } }),
    onSuccess,
  })
}

export function useDecideProcurement(id: string) {
  const onSuccess = useRefreshFinance()
  return useMutation({
    mutationFn: (body: { quoteId: string; justification: string }) =>
      api<Procurement>(`/finance/procurements/${id}/decision`, { method: 'PUT', body }),
    onSuccess,
  })
}
