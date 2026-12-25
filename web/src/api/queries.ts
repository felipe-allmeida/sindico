import { keepPreviousData, useMutation, useQueries, useQuery, useQueryClient, useInfiniteQuery } from '@tanstack/react-query'
import { session } from '../app/session/session'
import { api, upload, submitForm } from './client'
import type { UnitCards, UnitDetails, UnitExit, UnitFilter, UnitLayout, UnitMap, UnitPlan, UnitRange } from './types'
import type { AccessLogEntry, AuditList, DayRange, EmployeeContact, EmployeeDetails, EmployeeFunction, RecordedChange, RememberedDevice, AuditQuery } from './types'
import type { Brand, BuildingInfo, BuildingProfile, CatalogItem, Draw, Reservation, TakenSlot, ChatMessage, ConversationSummary, TicketOverview, CommonArea, AdminCondo, Contract, Session, SignInOptions, Survey, SurveyComment, Visit, VisitPhoto, Visits, BuildingDocument, Dashboard, DocumentCategory, Notice, Obligation, ObligationCategory, Obligations, Poll, PollCounting, PollTurnout, Entry, EntryCategory, FinancePanel, FindingVerdict, ImportRecord, MonthSummary, Procurement, Statement, StatementImport, StoredFile, Me, Member, MyUnit, ResidentKind, Role, Roster, RosterEntry, RosterOutcome, Ticket, TicketCategory, TicketDetails, TicketStatus, TicketSummary, Unit, ChatOutcome, ConversationList, TicketPage, NoticeReach } from './types'

// The panel reloads data every minute; there are no live updates.
const everyMinute = 60_000

export const keys = {
  me: ['me'] as const,
  devices: ['me', 'devices'] as const,
  dashboard: ['dashboard'] as const,
  units: ['units'] as const,
  /** Everything the screen of the units reads: the layout, the map, the cards and each unit. */
  unitScreen: ['unit-screen'] as const,
  myUnits: ['my-units'] as const,
  members: ['members'] as const,
  employees: ['employees'] as const,
  tickets: ['tickets'] as const,
  finance: ['finance'] as const,
  building: ['building'] as const,
  service: ['service'] as const,
  adminCondos: ['admin-condos'] as const,
}

export function useAdminCondos() {
  return useQuery({ queryKey: keys.adminCondos, queryFn: () => api<AdminCondo[]>('/admin/condos') })
}

/** Sends a message as if it came from a phone on WhatsApp and returns the replies. Nothing goes to Meta. */
export function useSimulateChat() {
  return useMutation({
    mutationFn: (body: { phone: string; text: string }) => api<{ replies: string[] }>('/admin/chat', { method: 'POST', body }),
  })
}

export function useCreateCondo() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (body: { condoName: string; managerName: string; managerEmail: string }) =>
      api<{ condoId: string }>('/admin/condos', { method: 'POST', body }),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.adminCondos }),
  })
}

/** Asks for a session inside the building; the caller swaps the sessions. */
export function useEnterCondo() {
  return useMutation({ mutationFn: (id: string) => api<Session>(`/admin/condos/${id}/enter`, { method: 'POST', body: {} }) })
}

/** Asks for a session in another building of the person; the caller swaps the sessions. */
export function useSwitchCondo() {
  return useMutation({ mutationFn: (condoId: string) => api<Session>('/auth/switch-condo', { method: 'POST', body: { condoId } }) })
}

/** Asks the server which ways of signing in it offers. Without an answer the screen offers the e-mail code. */
export function useSignInOptions() {
  return useQuery({ queryKey: ['sign-in-options'], queryFn: () => api<SignInOptions>('/auth/options'), staleTime: Infinity, retry: false })
}

/**
 * Asks for a link to create or change the password, sent to the e-mail given.
 * @remarks The server answers the same whether the e-mail is registered or not, so the answer says nothing about it.
 */
export function useRequestPasswordLink() {
  return useMutation({ mutationFn: (email: string) => api<void>('/auth/password-link', { method: 'POST', body: { email } }) })
}

export function useMe(enabled = true) {
  return useQuery({ queryKey: keys.me, queryFn: () => api<Me>('/me'), enabled, staleTime: 5 * everyMinute })
}

/**
 * Changes the name and the phone of the person signed in. The phone is sent every time: an empty one removes it.
 * @remarks The e-mail does not change here; it needs a code sent to the new address.
 */
export function useUpdateMe() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (body: { name: string; phone: string | null }) => api<{ name: string; email: string; phone: string | null }>('/me', { method: 'PUT', body }),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.me }),
  })
}

/**
 * Creates the password of the person signed in, or replaces the one they have.
 * @remarks Who has a password sends the current one; who has none sends only the new one.
 */
export function useChangePassword() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (body: { current?: string; password: string }) => api<void>('/me/password', { method: 'PUT', body }),
    onSuccess: () => {
      // The server ends every device remembered before the new password, this one too; the list of them is read again with the person.
      session.forget()
      return client.invalidateQueries({ queryKey: keys.me })
    },
  })
}

/** The devices on which the person stays signed in to this building. */
export function useDevices() {
  return useQuery({ queryKey: keys.devices, queryFn: () => api<RememberedDevice[]>('/me/devices') })
}

/** Ends a remembered device, which then asks to sign in again. */
export function useEndDevice() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api<void>(`/me/devices/${id}`, { method: 'DELETE' }),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.devices }),
  })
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

export function useEmployees(enabled: boolean, canManage: boolean) {
  return useQuery({
    queryKey: [...keys.employees, canManage],
    queryFn: () => api<(EmployeeContact | EmployeeDetails)[]>('/members/employees'), enabled, refetchInterval: everyMinute,
  })
}

export function useSaveEmployee(id?: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (body: { name: string; email: string; phone?: string; jobFunction: EmployeeFunction; unitId?: string; showContact: boolean }) =>
      id ? api<void>(`/members/employees/${id}`, { method: 'PUT', body }) : api<void>('/members/employees', { method: 'POST', body }),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.employees }),
  })
}

export function useRemoveEmployee() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api<void>(`/members/employees/${id}`, { method: 'DELETE' }),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.employees }),
  })
}

/** Every change to units or people invalidates the lists and the home screen. */
function useRefresh() {
  const client = useQueryClient()
  return () => {
    for (const queryKey of [keys.units, keys.members, keys.dashboard, keys.myUnits, keys.unitScreen]) void client.invalidateQueries({ queryKey })
  }
}

/** The condos that share the building and how it calls its towers. */
export function useUnitLayout(enabled = true) {
  return useQuery({ queryKey: [...keys.unitScreen, 'layout'], queryFn: () => api<UnitLayout>('/units/layout'), enabled })
}

/** Saves the whole list of the condos of the building and how it calls its towers. */
export function useSaveUnitLayout() {
  const onSuccess = useRefresh()
  return useMutation({
    mutationFn: (body: { blockWord: string; parts: { id: string | null; name: string }[] }) => api<UnitLayout>('/units/layout', { method: 'PUT', body }),
    onSuccess,
  })
}

/** The part of an address after the question mark, without the values left empty. */
const asked = (values: Record<string, string | number | undefined>): string => {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(values)) if (value !== undefined && value !== '') params.set(key, String(value))
  const text = params.toString()
  return text ? `?${text}` : ''
}

/** One tower of the building, unit by unit, with the counts of the whole building; no name comes with it. */
export function useUnitMap(part: string, block: string) {
  return useQuery({
    queryKey: [...keys.unitScreen, 'map', part, block], queryFn: () => api<UnitMap>(`/units/map${asked({ part, block })}`),
    placeholderData: keepPreviousData, refetchInterval: everyMinute,
  })
}

/** What the cards of units are asked for: the line of a tower, or a filter and a search over the whole building. */
export type UnitCardsQuery = { part?: string; block?: string; group?: string; filter?: UnitFilter | ''; q?: string }

/** The units of a floor, of a filter or of a search with the names of their people, sixty at a time. */
export function useUnitCards(cards: UnitCardsQuery, enabled = true) {
  return useInfiniteQuery({
    queryKey: [...keys.unitScreen, 'cards', cards],
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams()
      for (const [key, value] of Object.entries({ part: cards.part, block: cards.block, filter: cards.filter, q: cards.q })) if (value) params.set(key, value)
      // The group of the numbers with no pattern is the empty text, which still has to reach the server.
      if (cards.group !== undefined) params.set('group', cards.group)
      if (pageParam > 0) params.set('skip', String(pageParam))
      return api<UnitCards>(`/units/cards?${params.toString()}`)
    },
    initialPageParam: 0,
    getNextPageParam: (last, pages) => {
      const shown = pages.reduce((sum, page) => sum + page.units.length, 0)
      return last.units.length > 0 && shown < last.total ? shown : undefined
    },
    placeholderData: keepPreviousData, enabled,
  })
}

/** One unit with its people and their contacts. */
export function useUnit(unitId: string) {
  return useQuery({ queryKey: [...keys.unitScreen, 'unit', unitId], queryFn: () => api<UnitDetails>(`/units/${unitId}`) })
}

/** What a range of units would create, without saving it. Asked only when both ends are typed. */
export function useUnitPlan(range: UnitRange) {
  return useQuery({
    queryKey: [...keys.unitScreen, 'plan', range],
    queryFn: () => api<UnitPlan>('/units/range/plan', { method: 'POST', body: range }),
    enabled: range.first.trim() !== '' && range.last.trim() !== '', placeholderData: keepPreviousData, retry: false,
  })
}

/** Creates the units of a range, in one or more towers. */
export function useCreateUnitRange() {
  const onSuccess = useRefresh()
  return useMutation({ mutationFn: (range: UnitRange) => api<UnitPlan>('/units/range', { method: 'POST', body: range }), onSuccess })
}

export function useCreateUnits() {
  const onSuccess = useRefresh()
  return useMutation({
    mutationFn: (body: { part: string; block: string; numbers: string[] }) =>
      api<{ created: number; alreadyExisting: number; ids: string[] }>('/units', { method: 'POST', body }),
    onSuccess,
  })
}

/** Reads a spreadsheet or PDF of units and people and returns its lines checked. Nothing is saved. */
export function useReadRoster() {
  return useMutation({
    mutationFn: ({ file, part }: { file: File; part: string }) => upload<Roster>('/units/import/read', file, part ? { part } : {}),
  })
}

/** Checks again the lines of a roster after a correction. Nothing is saved. */
export function useCheckRoster() {
  return useMutation({
    mutationFn: (lines: RosterEntry[]) => api<Roster>('/units/import/check', { method: 'POST', body: { lines } }),
  })
}

export function useSaveRoster() {
  const onSuccess = useRefresh()
  return useMutation({
    mutationFn: ({ lines, createParts }: { lines: RosterEntry[]; createParts: boolean }) =>
      api<RosterOutcome>('/units/import', { method: 'POST', body: { lines, createParts } }),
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

/** Registers a person and links them to a unit in one action. A person the e-mail already names is linked, not made twice. */
export function useAddUnitPerson() {
  const onSuccess = useRefresh()
  return useMutation({
    mutationFn: ({ unitId, ...body }: { unitId: string; name: string; email: string; phone?: string; kind: ResidentKind }) =>
      api<{ userId: string; added: boolean }>(`/units/${unitId}/people`, { method: 'POST', body }),
    onSuccess,
  })
}

/** What would happen if a person left a unit. Asked only when someone is about to confirm it. */
export function useUnitExitPlan(unitId: string, userId: string, enabled: boolean) {
  return useQuery({
    // Kept apart from the keys of the units screen: leaving refreshes those, and the question must not be asked again of a link that is gone.
    queryKey: ['unit-exit', unitId, userId],
    queryFn: () => api<UnitExit>(`/units/${unitId}/residents/${userId}/exit`), enabled, staleTime: 0, gcTime: 0, retry: false,
  })
}

/** Takes a person out of a unit and, when it was their only one, out of the building, with the bookings they had ahead. */
export function useLeaveUnit() {
  const onSuccess = useRefresh()
  return useMutation({
    mutationFn: (link: { unitId: string; userId: string }) =>
      api<UnitExit>(`/units/${link.unitId}/residents/${link.userId}/exit`, { method: 'POST' }),
    onSuccess,
  })
}

/** Corrects the part, the block and the number of a unit. */
export function useEditUnit() {
  const onSuccess = useRefresh()
  return useMutation({
    mutationFn: ({ unitId, ...body }: { unitId: string; part: string; block: string; number: string }) =>
      api<void>(`/units/${unitId}`, { method: 'PUT', body }),
    onSuccess,
  })
}

/** Deletes a unit with no history, with the links of its people. */
export function useDeleteUnit() {
  const onSuccess = useRefresh()
  return useMutation({
    mutationFn: (unitId: string) => api<void>(`/units/${unitId}`, { method: 'DELETE' }),
    onSuccess,
  })
}

/** Takes a person out of the building, with the links to its units; their requests stay. */
export function useRemoveMember() {
  const onSuccess = useRefresh()
  return useMutation({
    mutationFn: (userId: string) => api<void>(`/members/${userId}`, { method: 'DELETE' }),
    onSuccess,
  })
}

export function useChangeRole() {
  const onSuccess = useRefresh()
  return useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: Role }) => api<void>(`/members/${userId}/role`, { method: 'PUT', body: { role } }),
    onSuccess,
  })
}

/** Changes the e-mail a person signs in with. */
export function useChangeEmail() {
  const onSuccess = useRefresh()
  return useMutation({
    mutationFn: ({ userId, email }: { userId: string; email: string }) => api<void>(`/members/${userId}/email`, { method: 'PUT', body: { email } }),
    onSuccess,
  })
}

export function useAddMember() {
  const onSuccess = useRefresh()
  return useMutation({
    // A phone that is not sent stays as it is; an empty one is cleared.
    mutationFn: (body: { name: string; email: string; role: Role; phone?: string }) =>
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

/** The dates of a period as the API reads them in an address. */
const between = (range: DayRange) => `from=${range.from}&to=${range.to}`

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

export function useStatement(month: string, enabled = true) {
  return useQuery({
    queryKey: [...keys.finance, 'statement', month],
    queryFn: () => api<Statement>(month ? `/finance/statement?month=${month}` : '/finance/statement'),
    enabled,
    refetchInterval: everyMinute,
  })
}

/** A month in a few lines; `account` is one account alone (empty for the general one) or nothing for all of them. */
export function useMonthSummary(month: string, account: string | null, enabled = true) {
  const only = account === null ? '' : `&account=${encodeURIComponent(account)}`
  return useQuery({ queryKey: [...keys.finance, 'summary', month, account], queryFn: () => api<MonthSummary>(`/finance/summary?month=${month}${only}`), enabled })
}

/** The summaries of several months of every account, oldest first, for what each month has to check. */
export function useMonthSummaries(months: readonly string[], enabled = true) {
  return useQueries({
    queries: months.map((month) => ({
      queryKey: [...keys.finance, 'summary', month, null],
      queryFn: () => api<MonthSummary>(`/finance/summary?month=${month}`),
      enabled,
    })),
  })
}

/** The entries between two dates, with the totals and those of the period before. */
export function useStatementBetween(range: DayRange, enabled = true) {
  return useQuery({
    queryKey: [...keys.finance, 'statement', range.from, range.to],
    queryFn: () => api<Statement>(`/finance/statement?${between(range)}`),
    enabled,
    refetchInterval: everyMinute,
  })
}

export function useFinancePanel(enabled = true) {
  return useQuery({ enabled, queryKey: [...keys.finance, 'panel'], queryFn: () => api<FinancePanel>('/finance/panel') })
}

export function useImports(enabled = true) {
  return useQuery({ queryKey: [...keys.finance, 'imports'], queryFn: () => api<ImportRecord[]>('/finance/imports'), enabled })
}

export function useProcurements(enabled = true) {
  return useQuery({ queryKey: [...keys.finance, 'procurements'], queryFn: () => api<Procurement[]>('/finance/procurements'), enabled, refetchInterval: everyMinute })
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
  account: string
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

export function useObligations(enabled = true) {
  return useQuery({ queryKey: [...keys.building, 'obligations'], queryFn: () => api<Obligations>('/building/obligations'), enabled, refetchInterval: everyMinute })
}

export function useNotices(enabled = true) {
  return useQuery({ queryKey: [...keys.building, 'notices'], queryFn: () => api<Notice[]>('/building/notices'), enabled, refetchInterval: everyMinute })
}

export function useDocuments() {
  // While the text of a document is being read the list is asked again every few seconds.
  return useQuery({
    queryKey: [...keys.building, 'documents'], queryFn: () => api<BuildingDocument[]>('/building/documents'),
    refetchInterval: (query) => (query.state.data?.some((d) => d.reading === 'Waiting') ? 5_000 : everyMinute),
  })
}

export function usePolls(enabled = true) {
  return useQuery({ queryKey: [...keys.building, 'polls'], queryFn: () => api<Poll[]>('/building/polls'), enabled, refetchInterval: everyMinute })
}

/** Who voted in a poll and who did not, without what anybody chose. Only the team reads it. */
export function usePollTurnout(id: string, enabled: boolean) {
  return useQuery({ queryKey: [...keys.building, 'polls', id, 'turnout'], queryFn: () => api<PollTurnout>(`/building/polls/${id}/turnout`), enabled })
}

/** A poll as the team writes it. */
export interface NewPoll {
  question: string
  explanation: string
  options: string[]
  counting: PollCounting
  ownersOnly: boolean
  lastDay: string
}

/** Every change to a poll reloads the polls and who voted in them. */
function useRefreshPolls() {
  const client = useQueryClient()
  return () => void client.invalidateQueries({ queryKey: [...keys.building, 'polls'] })
}

export function useOpenPoll() {
  const onSuccess = useRefreshPolls()
  return useMutation({ mutationFn: (body: NewPoll) => api<Poll>('/building/polls', { method: 'POST', body }), onSuccess })
}

export function useVoteInPoll() {
  const onSuccess = useRefreshPolls()
  return useMutation({
    mutationFn: ({ id, optionId }: { id: string; optionId: string }) => api<Poll>(`/building/polls/${id}/vote`, { method: 'PUT', body: { optionId } }),
    onSuccess,
  })
}

export function useChangePollLastDay() {
  const onSuccess = useRefreshPolls()
  return useMutation({
    mutationFn: ({ id, lastDay }: { id: string; lastDay: string }) => api<Poll>(`/building/polls/${id}/last-day`, { method: 'PUT', body: { lastDay } }),
    onSuccess,
  })
}

export function useClosePoll() {
  const onSuccess = useRefreshPolls()
  return useMutation({ mutationFn: (id: string) => api<Poll>(`/building/polls/${id}/close`, { method: 'PUT' }), onSuccess })
}

/** Every change to obligations, notices or documents invalidates the three lists. */
function useRefreshBuilding() {
  const client = useQueryClient()
  return () => void client.invalidateQueries({ queryKey: keys.building })
}

export function useCreateObligation() {
  const onSuccess = useRefreshBuilding()
  return useMutation({
    mutationFn: (body: ObligationTerms) => api<Obligation>('/building/obligations', { method: 'POST', body }),
    onSuccess,
  })
}

/** What the team writes about a deadline, when adding it and when correcting it. */
export type ObligationTerms = { title: string; category: ObligationCategory; dueDate: string; recurrenceMonths: number; notes: string; leadDays: number }

/** Corrects what was written about a deadline; what was recorded each time it was done stays as it is. */
export function useCorrectObligation() {
  const onSuccess = useRefreshBuilding()
  return useMutation({
    mutationFn: ({ id, ...body }: ObligationTerms & { id: string }) => api<Obligation>(`/building/obligations/${id}`, { method: 'PUT', body }),
    onSuccess,
  })
}

/** Gives a record left without proof its report, stored first as a document of the building under this title. */
export function useAttachProof() {
  const onSuccess = useRefreshBuilding()
  return useMutation({
    mutationFn: async ({ id, completionId, file, title }: { id: string; completionId: string; file: File; title: string }) => {
      const documentId = (await upload<BuildingDocument>('/building/documents', file, { title, category: 'Reports' })).id
      return api<Obligation>(`/building/obligations/${id}/completions/${completionId}/proof`, { method: 'PUT', body: { documentId } })
    },
    onSuccess,
  })
}

/** Dates an obligation of the catalog that was never done. */
export function useSetObligationDueDate() {
  const onSuccess = useRefreshBuilding()
  return useMutation({
    mutationFn: ({ id, dueDate }: { id: string; dueDate: string }) =>
      api<Obligation>(`/building/obligations/${id}/due-date`, { method: 'PUT', body: { dueDate } }),
    onSuccess,
  })
}

/** The obligation catalog, with what applies to the building and what is already in its agenda; for the team only. */
export function useObligationCatalog() {
  return useQuery({ queryKey: [...keys.building, 'obligations', 'catalog'], queryFn: () => api<CatalogItem[]>('/building/obligations/catalog') })
}

/** Adds items of the catalog to the agenda, with no due date yet. */
export function useAddFromCatalog() {
  const onSuccess = useRefreshBuilding()
  return useMutation({
    mutationFn: (keys: string[]) => api<Obligation[]>('/building/obligations/catalog', { method: 'POST', body: { keys } }),
    onSuccess,
  })
}

/** What the building has: elevator, piped gas, generator, pool and employees of its own. */
export function useBuildingProfile(enabled = true) {
  return useQuery({ queryKey: [...keys.building, 'profile'], queryFn: () => api<BuildingProfile>('/building/profile'), enabled })
}

export function useSaveBuildingProfile() {
  const onSuccess = useRefreshBuilding()
  return useMutation({
    mutationFn: (profile: BuildingProfile) => api<BuildingProfile>('/building/profile', { method: 'PUT', body: profile }),
    onSuccess,
  })
}

/** Saves what the building has and puts in its agenda what the law and the standards ask of it. */
export function useOnboardBuilding() {
  const onSuccess = useRefreshBuilding()
  return useMutation({
    mutationFn: (profile: BuildingProfile) => api<{ added: number }>('/building/onboarding', { method: 'POST', body: profile }),
    onSuccess,
  })
}

export interface NewCompletion {
  id: string
  doneOn: string
  /** Who did the service; asked once the deadline has a due date. */
  company?: string
  note: string
  /** The proof, stored as a document of the building under this title before the completion is recorded. */
  proof: { file: File; title: string } | null
}

export function useCompleteObligation() {
  const onSuccess = useRefreshBuilding()
  return useMutation({
    mutationFn: async ({ id, doneOn, company, note, proof }: NewCompletion) => {
      const documentId = proof
        ? (await upload<BuildingDocument>('/building/documents', proof.file, { title: proof.title, category: 'Reports' })).id
        : null
      return api<Obligation>(`/building/obligations/${id}/completion`, { method: 'PUT', body: { doneOn, company, note, documentId } })
    },
    onSuccess,
  })
}

export function useCancelObligation() {
  const onSuccess = useRefreshBuilding()
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => api<Obligation>(`/building/obligations/${id}/cancel`, { method: 'PUT', body: { reason } }),
    onSuccess,
  })
}

/** Who a notice sent now would go to. Asked again each time the form opens, since the people of the building change. */
export function useNoticeReach() {
  return useQuery({ queryKey: [...keys.building, 'notices', 'reach'], queryFn: () => api<NoticeReach>('/building/notices/reach') })
}

/** The notices as the team sees them: the ones waiting for their time first, then the ones that went out. */
export function useTeamNotices() {
  return useQuery({
    queryKey: [...keys.building, 'notices', 'team'], queryFn: () => api<Notice[]>('/building/notices?scheduled=true'), refetchInterval: everyMinute,
  })
}

/** What is written in a notice. With a day and a time, in Brasília, it waits for them; without, it goes out now. */
export type NoticeText = { title: string; body: string; day?: string; time?: string; files: File[] }

const noticeFields = (notice: NoticeText): Record<string, string> => ({
  title: notice.title, body: notice.body, ...(notice.day && notice.time ? { day: notice.day, time: notice.time } : {}),
})

export function usePublishNotice() {
  const onSuccess = useRefreshBuilding()
  return useMutation({ mutationFn: (notice: NoticeText) => submitForm<Notice>('/building/notices', noticeFields(notice), notice.files), onSuccess })
}

/** Changes a notice that waits for its time. `keep` names the files it already has and keeps. */
export function useEditNotice() {
  const onSuccess = useRefreshBuilding()
  return useMutation({
    mutationFn: (notice: NoticeText & { id: string; keep: string[] }) =>
      submitForm<Notice>(`/building/notices/${notice.id}`, { ...noticeFields(notice), keep: notice.keep }, notice.files, 'files', 'PUT'),
    onSuccess,
  })
}

export function useSendNoticeNow() {
  const onSuccess = useRefreshBuilding()
  return useMutation({ mutationFn: (id: string) => api<void>(`/building/notices/${id}/send-now`, { method: 'PUT' }), onSuccess })
}

export function useCancelNotice() {
  const onSuccess = useRefreshBuilding()
  return useMutation({ mutationFn: (id: string) => api<void>(`/building/notices/${id}/cancel`, { method: 'PUT' }), onSuccess })
}

export function useUploadDocument() {
  const onSuccess = useRefreshBuilding()
  return useMutation({
    mutationFn: ({ file, title, category, useInAnswers }: { file: File; title: string; category: DocumentCategory; useInAnswers: boolean }) =>
      upload<BuildingDocument>('/building/documents', file, { title, category, useInAnswers: useInAnswers ? 'true' : 'false' }),
    onSuccess,
  })
}

export function useAnswerFromDocument() {
  const onSuccess = useRefreshBuilding()
  return useMutation({
    mutationFn: ({ id, use }: { id: string; use: boolean }) => api<BuildingDocument>(`/building/documents/${id}/answers`, { method: 'PUT', body: { use } }),
    onSuccess,
  })
}

/** How the assistant was used between two dates, each ask counted once; without dates, in the last 30 days. */
export function useConversationSummary(range: DayRange | null = null, enabled = true) {
  return useQuery({
    enabled,
    queryKey: ['conversations', 'summary', range?.from ?? '', range?.to ?? ''],
    queryFn: () => api<ConversationSummary>(range ? `/conversations/summary?${between(range)}` : '/conversations/summary'),
    refetchInterval: everyMinute,
  })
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

/**
 * The conversations with the assistant that a result and a search leave, filtered by the server.
 * @remarks Each read is recorded in the audit, so the list is not asked again every minute. While a new search is on its way the list of the one before stays.
 */
export function useConversations(outcome: ChatOutcome | '' = '', q = '') {
  const search = new URLSearchParams({ ...(outcome && { outcome }), ...(q && { q }) }).toString()
  return useQuery({
    queryKey: ['conversations', 'list', outcome, q],
    queryFn: () => api<ConversationList>(`/conversations${search ? `?${search}` : ''}`),
    placeholderData: (previous) => previous,
  })
}

export function useConversation(userId: string) {
  return useQuery({ queryKey: ['conversations', userId], queryFn: () => api<ChatMessage[]>(`/conversations/${userId}`), refetchInterval: everyMinute })
}

export function useAreas() {
  return useQuery({ queryKey: [...keys.building, 'areas'], queryFn: () => api<CommonArea[]>('/building/areas'), refetchInterval: everyMinute })
}

export function useSaveArea() {
  const onSuccess = useRefreshBuilding()
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: Omit<CommonArea, 'id' | 'photos'> }) =>
      api<CommonArea>(id ? `/building/areas/${id}` : '/building/areas', { method: id ? 'PUT' : 'POST', body }),
    onSuccess,
  })
}

export function useReservations(enabled = true) {
  return useQuery({ queryKey: [...keys.building, 'reservations'], queryFn: () => api<Reservation[]>('/building/reservations'), refetchInterval: everyMinute, enabled })
}

export function useTakenSlots(areaId: string) {
  return useQuery({ queryKey: [...keys.building, 'taken', areaId], queryFn: () => api<TakenSlot[]>(`/building/areas/${areaId}/taken`), refetchInterval: everyMinute })
}

/** The taken days and shifts of several areas at once, one request per area, sharing the cache of useTakenSlots. */
export function useTakenSlotsOf(areaIds: string[]) {
  return useQueries({
    queries: areaIds.map((areaId) => ({
      queryKey: [...keys.building, 'taken', areaId],
      queryFn: () => api<TakenSlot[]>(`/building/areas/${areaId}/taken`),
      refetchInterval: everyMinute,
    })),
  })
}

export function useAskReservation() {
  const onSuccess = useRefreshBuilding()
  return useMutation({
    mutationFn: (body: { areaId: string; date: string; shift: string | null; note: string }) => api<Reservation>('/building/reservations', { method: 'POST', body }),
    onSuccess,
  })
}

export function useDecideReservation() {
  const onSuccess = useRefreshBuilding()
  return useMutation({
    mutationFn: ({ id, action, reason }: { id: string; action: 'confirm' | 'refuse' | 'cancel'; reason?: string }) =>
      api<Reservation>(`/building/reservations/${id}/${action}`, { method: 'PUT', body: action === 'confirm' ? undefined : { reason: reason ?? '' } }),
    onSuccess,
  })
}

export function useDraws() {
  return useQuery({ queryKey: [...keys.building, 'draws'], queryFn: () => api<Draw[]>('/building/draws'), refetchInterval: everyMinute })
}

export function useSaveDraw() {
  const onSuccess = useRefreshBuilding()
  return useMutation({ mutationFn: (body: { areaId: string; date: string; title: string }) => api<Draw>('/building/draws', { method: 'POST', body }), onSuccess })
}

export function useDrawAction() {
  const onSuccess = useRefreshBuilding()
  return useMutation({ mutationFn: ({ id, action }: { id: string; action: 'run' | 'remove' }) => api<unknown>(`/building/draws/${id}/${action}`, { method: 'PUT' }), onSuccess })
}

export function useInfo() {
  return useQuery({ queryKey: [...keys.building, 'info'], queryFn: () => api<BuildingInfo[]>('/building/info'), refetchInterval: everyMinute })
}

export function useSaveTopic() {
  const onSuccess = useRefreshBuilding()
  return useMutation({
    mutationFn: ({ topic, title, text }: { topic: string; title: string; text: string }) =>
      api<BuildingInfo | undefined>(`/building/info/topics/${topic}`, { method: 'PUT', body: { title, text } }),
    onSuccess,
  })
}

export function useSaveInfo() {
  const onSuccess = useRefreshBuilding()
  return useMutation({
    mutationFn: ({ id, title, text }: { id?: string; title: string; text: string }) =>
      api<BuildingInfo>(id ? `/building/info/${id}` : '/building/info', { method: id ? 'PUT' : 'POST', body: { title, text } }),
    onSuccess,
  })
}

export function useRemoveInfo() {
  const onSuccess = useRefreshBuilding()
  return useMutation({ mutationFn: (id: string) => api<void>(`/building/info/${id}/remove`, { method: 'PUT' }), onSuccess })
}

export function useAddAreaPhotos() {
  const onSuccess = useRefreshBuilding()
  return useMutation({ mutationFn: ({ id, files }: { id: string; files: File[] }) => submitForm<CommonArea>(`/building/areas/${id}/photos`, {}, files), onSuccess })
}

export function useRemoveAreaPhoto() {
  const onSuccess = useRefreshBuilding()
  return useMutation({ mutationFn: ({ id, photoId }: { id: string; photoId: string }) => api<void>(`/building/areas/${id}/photos/${photoId}`, { method: 'DELETE' }), onSuccess })
}

/** The bookings of an area that still stand between two days, which closing it on those days cancels. */
export function useClosureBookings(areaId: string, firstDay: string, lastDay: string, enabled: boolean) {
  return useQuery({
    queryKey: [...keys.building, 'closure-bookings', areaId, firstDay, lastDay],
    queryFn: () => api<Reservation[]>(`/building/areas/${areaId}/closure/bookings?firstDay=${firstDay}&lastDay=${lastDay}`),
    enabled,
  })
}

/** Closes an area for a while, or changes the closure it has; `bookings` are the ones seen, which are cancelled. */
export function useCloseArea() {
  const onSuccess = useRefreshBuilding()
  const onError = useRefreshBuilding()
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: { reason: string; firstDay: string; lastDay: string; bookings: string[] } }) =>
      api<CommonArea>(`/building/areas/${id}/closure`, { method: 'PUT', body }),
    onSuccess,
    // A refusal can be that the bookings changed, so the list is read again either way.
    onError,
  })
}

export function useReopenArea() {
  const onSuccess = useRefreshBuilding()
  return useMutation({ mutationFn: (id: string) => api<CommonArea>(`/building/areas/${id}/reopen`, { method: 'PUT' }), onSuccess })
}

export function useRemoveArea() {
  const onSuccess = useRefreshBuilding()
  return useMutation({ mutationFn: (id: string) => api<void>(`/building/areas/${id}/remove`, { method: 'PUT' }), onSuccess })
}

export function useRemoveDocument() {
  const onSuccess = useRefreshBuilding()
  return useMutation({ mutationFn: (id: string) => api<void>(`/building/documents/${id}/remove`, { method: 'PUT' }), onSuccess })
}

/** The contract, with how each written commitment was marked in a month. */
export function useContract(month?: string, enabled = true) {
  return useQuery({
    queryKey: [...keys.service, 'contract', month ?? 'now'],
    queryFn: () => api<Contract>(month ? `/service/contract?month=${month}` : '/service/contract'),
    enabled,
  })
}

export type ContractInput = Omit<Contract, 'custom' | 'updatedAt'> & { custom: { id?: string; text: string }[] }

export function useMarkCommitment(month: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, kept }: { id: string; kept: boolean | null }) =>
      api<Contract>(`/service/commitments/${id}/marks/${month}`, { method: 'PUT', body: { kept } }),
    onSuccess: () => void client.invalidateQueries({ queryKey: [...keys.service, 'contract'] }),
  })
}

/** New terms change the target of the requests and the quotes asked of each hiring, so everything is read again. */
export function useChangeContract() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (body: ContractInput) => api<Contract>('/service/contract', { method: 'PUT', body }),
    onSuccess: () => void client.invalidateQueries(),
  })
}

/** The address of a stored logo. A new logo has a new address, so a cached one is never shown in its place. */
export const logoPath = (id: string) => `/service/brand/logo/${id}`

export function useBrand() {
  return useQuery({ queryKey: [...keys.service, 'brand'], queryFn: () => api<Brand>('/service/brand') })
}

/** Each change answers the whole brand, which takes the place of the one read. */
function useBrandChange<T>(mutationFn: (input: T) => Promise<Brand>) {
  const client = useQueryClient()
  return useMutation({ mutationFn, onSuccess: (brand) => client.setQueryData([...keys.service, 'brand'], brand) })
}

export const useRenameBrand = () => useBrandChange((name: string) => api<Brand>('/service/brand', { method: 'PUT', body: { name } }))
export const useUploadLogo = () => useBrandChange((file: File) => upload<Brand>('/service/brand/logo', file))
export const useRemoveLogo = () => useBrandChange(() => api<Brand>('/service/brand/logo', { method: 'DELETE' }))

export function useVisits(month: string, enabled = true) {
  return useQuery({
    queryKey: [...keys.service, 'visits', month],
    queryFn: () => api<Visits>(month ? `/service/visits?month=${month}` : '/service/visits'),
    enabled,
    refetchInterval: everyMinute,
  })
}

export function useSurveys(enabled = true) {
  return useQuery({ queryKey: [...keys.service, 'surveys'], queryFn: () => api<Survey[]>('/service/surveys'), enabled, refetchInterval: everyMinute })
}

export function useSurveyComments(id: string, enabled: boolean) {
  return useQuery({ queryKey: [...keys.service, 'surveys', id, 'comments'], queryFn: () => api<SurveyComment[]>(`/service/surveys/${id}/comments`), enabled })
}

/** Every change to visits or surveys invalidates both. */
function useRefreshService() {
  const client = useQueryClient()
  return () => void client.invalidateQueries({ queryKey: keys.service })
}

/** Sends the photos of a visit one at a time and returns how many could not be sent. */
async function sendPhotos(visitId: string, photos: File[]): Promise<number> {
  let failed = 0
  for (const photo of photos) {
    await upload<VisitPhoto>(`/service/visits/${visitId}/photos`, photo).catch(() => { failed += 1 })
  }
  return failed
}

export function useRecordVisit() {
  const onSettled = useRefreshService()
  return useMutation({
    /** The visit is recorded first; a photo that fails does not undo it and is counted in `failedPhotos`. */
    mutationFn: async ({ date, notes, photos }: { date: string; notes: string; photos: File[] }) => {
      const visit = await api<Visit>('/service/visits', { method: 'POST', body: { date, notes } })
      return { visit, failedPhotos: await sendPhotos(visit.id, photos) }
    },
    onSettled,
  })
}

export function useAddVisitPhotos() {
  const onSettled = useRefreshService()
  return useMutation({
    mutationFn: async ({ id, photos }: { id: string; photos: File[] }) => ({ failedPhotos: await sendPhotos(id, photos) }),
    onSettled,
  })
}

export function useVoidVisit() {
  const onSuccess = useRefreshService()
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => api<Visit>(`/service/visits/${id}/void`, { method: 'PUT', body: { reason } }),
    onSuccess,
  })
}

export function useOpenSurvey() {
  const onSuccess = useRefreshService()
  return useMutation({ mutationFn: (body: { title: string }) => api<Survey>('/service/surveys', { method: 'POST', body }), onSuccess })
}

export function useCloseSurvey() {
  const onSuccess = useRefreshService()
  return useMutation({ mutationFn: (id: string) => api<Survey>(`/service/surveys/${id}/close`, { method: 'PUT' }), onSuccess })
}

export function useAnswerSurvey() {
  const onSuccess = useRefreshService()
  return useMutation({
    mutationFn: ({ id, score, comment }: { id: string; score: number; comment: string }) =>
      api<Survey>(`/service/surveys/${id}/answer`, { method: 'PUT', body: { score, comment } }),
    onSuccess,
  })
}

export interface StatementFile {
  file: File
  account: string
}

/** Reads a statement of the administrator and answers what importing it would record; nothing is recorded. */
export function usePreviewImport() {
  return useMutation({ mutationFn: ({ file, account }: StatementFile) => upload<StatementImport>('/finance/imports/preview', file, { account }) })
}

/** Records the new lines of a statement as entries. */
export function useConfirmImport() {
  const onSuccess = useRefreshFinance()
  return useMutation({ mutationFn: ({ file, account }: StatementFile) => upload<StatementImport>('/finance/imports', file, { account }), onSuccess })
}

/** Records what the team concluded about a finding of a month. */
export function useReviewFinding(month: string) {
  const onSuccess = useRefreshFinance()
  return useMutation({
    mutationFn: ({ key, verdict, note }: { key: string; verdict: FindingVerdict; note: string }) =>
      api<{ key: string }>(`/finance/findings/${key}`, { method: 'PUT', body: { month, verdict, note } }),
    onSuccess,
  })
}

/** The statements of several months at once, in the order asked, sharing the cache of `useStatement`. */
export function useStatements(months: readonly string[], enabled = true) {
  return useQueries({
    queries: months.map((month) => ({
      queryKey: [...keys.finance, 'statement', month],
      queryFn: () => api<Statement>(`/finance/statement?month=${month}`),
      enabled,
      refetchInterval: everyMinute,
    })),
  })
}

/** The address of a list of the audit, with only the filters that are on. */
function auditPath(list: string, query: AuditQuery, more: Record<string, readonly string[]>): string {
  const params = new URLSearchParams({ page: String(query.page) })
  if (query.from) params.set('from', query.from)
  if (query.to) params.set('to', query.to)
  for (const role of query.roles) params.append('role', role)
  for (const [name, values] of Object.entries(more)) for (const value of values) params.append(name, value)
  if (query.q.trim()) params.set('q', query.q.trim())
  return `/audit/${list}?${params}`
}

/**
 * What was created, changed and removed, newest first, twenty lines at a time, with how many the filters leave. The
 * filters and the search look at every record: `entities` are the kinds of thing and `actions` what was done to them.
 * The page before stays on the screen while the next one loads.
 */
export function useChanges(query: AuditQuery & { entities: readonly string[]; actions: readonly string[] }, enabled = true) {
  const path = auditPath('changes', query, { entity: query.entities, action: query.actions })
  return useQuery({ queryKey: ['audit', path], queryFn: () => api<AuditList<RecordedChange>>(path), placeholderData: keepPreviousData, enabled })
}

/** The reads of personal data, newest first, twenty lines at a time; `resources` are the kinds of thing opened. */
export function useAccessLog(query: AuditQuery & { resources: readonly string[] }, enabled = true) {
  const path = auditPath('access-log', query, { resource: query.resources })
  return useQuery({ queryKey: ['audit', path], queryFn: () => api<AuditList<AccessLogEntry>>(path), placeholderData: keepPreviousData, enabled })
}
