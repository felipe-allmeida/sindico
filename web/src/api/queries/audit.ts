// The audit: what changed in the building and who opened personal data.
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api } from '../client'
import type { AccessLogEntry, AuditList, AuditQuery, RecordedChange } from '../types'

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
