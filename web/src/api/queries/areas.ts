// The common areas: their rules, photos and shifts, the bookings and the draws.
import { useMutation, useQueries, useQuery } from '@tanstack/react-query'
import { api, submitForm } from '../client'
import type { CommonArea, Draw, Reservation, TakenSlot } from '../types'
import { everyMinute, keys, useRefreshBuilding } from './shared'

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

export function useReservations() {
  return useQuery({ queryKey: [...keys.building, 'reservations'], queryFn: () => api<Reservation[]>('/building/reservations'), refetchInterval: everyMinute })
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

export function useAddAreaPhotos() {
  const onSuccess = useRefreshBuilding()
  return useMutation({ mutationFn: ({ id, files }: { id: string; files: File[] }) => submitForm<CommonArea>(`/building/areas/${id}/photos`, {}, files), onSuccess })
}

export function useRemoveAreaPhoto() {
  const onSuccess = useRefreshBuilding()
  return useMutation({ mutationFn: ({ id, photoId }: { id: string; photoId: string }) => api<void>(`/building/areas/${id}/photos/${photoId}`, { method: 'DELETE' }), onSuccess })
}

export function useRemoveArea() {
  const onSuccess = useRefreshBuilding()
  return useMutation({ mutationFn: (id: string) => api<void>(`/building/areas/${id}/remove`, { method: 'PUT' }), onSuccess })
}
