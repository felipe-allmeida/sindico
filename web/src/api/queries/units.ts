// The units of the building: the map, the cards, one unit, creating them, the roster and who lives in each.
import { keepPreviousData, useMutation, useQuery, useInfiniteQuery } from '@tanstack/react-query'
import { api, upload } from '../client'
import type { Dashboard, MyUnit, ResidentKind, Roster, RosterEntry, RosterOutcome, Unit, UnitCards, UnitDetails, UnitExit, UnitFilter, UnitLayout, UnitMap, UnitPlan, UnitRange } from '../types'
import { everyMinute, keys, useRefresh } from './shared'

export function useDashboard(enabled: boolean) {
  return useQuery({ queryKey: keys.dashboard, queryFn: () => api<Dashboard>('/dashboard'), enabled, refetchInterval: everyMinute })
}

export function useUnits(enabled = true) {
  return useQuery({ queryKey: keys.units, queryFn: () => api<Unit[]>('/units'), enabled, refetchInterval: everyMinute })
}

export function useMyUnits() {
  return useQuery({ queryKey: keys.myUnits, queryFn: () => api<MyUnit[]>('/my/units') })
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
