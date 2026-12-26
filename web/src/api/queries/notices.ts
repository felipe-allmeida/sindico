// The notices of the building.
import { useMutation, useQuery } from '@tanstack/react-query'
import { api, submitForm } from '../client'
import type { Notice } from '../types'
import { everyMinute, keys, useRefreshBuilding } from './shared'

export function useNotices(enabled = true) {
  return useQuery({ queryKey: [...keys.building, 'notices'], queryFn: () => api<Notice[]>('/building/notices'), enabled, refetchInterval: everyMinute })
}

export function usePublishNotice() {
  const onSuccess = useRefreshBuilding()
  return useMutation({ mutationFn: (notice: { title: string; body: string; files: File[] }) => submitForm<Notice>('/building/notices', { title: notice.title, body: notice.body }, notice.files), onSuccess })
}
