// The notices of the building and how they are sent.
import { useMutation, useQuery } from '@tanstack/react-query'
import { api, submitForm } from '../client'
import type { Notice, NoticeReach } from '../types'
import { everyMinute, keys, useRefreshBuilding } from './shared'

export function useNotices(enabled = true) {
  return useQuery({ queryKey: [...keys.building, 'notices'], queryFn: () => api<Notice[]>('/building/notices'), enabled, refetchInterval: everyMinute })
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
