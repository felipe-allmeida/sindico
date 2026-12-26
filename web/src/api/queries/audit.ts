// The audit: what changed in the building and who opened personal data.
import { useQuery } from '@tanstack/react-query'
import { api } from '../client'
import type { AccessLogEntry, AuditList, RecordedChange } from '../types'

/**
 * What was created, changed and removed, newest first, one page at a time; an empty kind lists every kind of thing.
 * The server also tells the total and takes a period, roles, actions and a text, which the screen of today does not ask for.
 */
export function useChanges(page: number, pageSize: number, kind: string) {
  return useQuery({
    queryKey: ['audit', 'changes', page, pageSize, kind],
    queryFn: async () => (await api<AuditList<RecordedChange>>(`/audit/changes?page=${page}&pageSize=${pageSize}${kind ? `&entity=${encodeURIComponent(kind)}` : ''}`)).items,
  })
}

/** The reads of personal data, newest first, one page at a time; pages start at 1. */
export function useAccessLog(page: number, pageSize: number) {
  return useQuery({
    queryKey: ['audit', 'access-log', page, pageSize],
    queryFn: async () => (await api<AuditList<AccessLogEntry>>(`/audit/access-log?page=${page}&pageSize=${pageSize}`)).items,
  })
}
