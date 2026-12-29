// The information of the building that residents ask about.
import { useMutation, useQuery } from '@tanstack/react-query'
import { api } from '../client'
import type { BuildingInfo } from '../types'
import { everyMinute, keys, useRefreshBuilding } from './shared'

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
