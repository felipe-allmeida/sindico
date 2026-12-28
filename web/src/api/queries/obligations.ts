// The deadlines of the building: obligations, the catalog, what the building has and what was done.
import { useMutation, useQuery } from '@tanstack/react-query'
import { api } from '../client'
import type { BuildingProfile, CatalogItem, Obligation, ObligationCategory, Obligations } from '../types'
import { everyMinute, keys, useRefreshBuilding } from './shared'

export function useObligations(enabled = true) {
  return useQuery({ queryKey: [...keys.building, 'obligations'], queryFn: () => api<Obligations>('/building/obligations'), enabled, refetchInterval: everyMinute })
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

export function useCancelObligation() {
  const onSuccess = useRefreshBuilding()
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => api<Obligation>(`/building/obligations/${id}/cancel`, { method: 'PUT', body: { reason } }),
    onSuccess,
  })
}
