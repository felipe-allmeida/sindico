// The units of the building: the map, the cards, one unit, creating them, the roster and who lives in each.
import { useMutation, useQuery } from '@tanstack/react-query'
import { api, upload } from '../client'
import type { Dashboard, MyUnit, ResidentKind, Roster, RosterEntry, RosterOutcome, Unit } from '../types'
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

export function useCreateUnits() {
  const onSuccess = useRefresh()
  return useMutation({
    mutationFn: (body: { part: string; block: string; numbers: string[] }) =>
      api<{ created: number; alreadyExisting: number }>('/units', { method: 'POST', body }),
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
    mutationFn: (lines: RosterEntry[]) => api<RosterOutcome>('/units/import', { method: 'POST', body: { lines } }),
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
