// The accounts: statements, entries, receipts, hirings and the import of the bank statement.
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, upload } from '../client'
import type { DayRange, Entry, EntryCategory, FinancePanel, FindingVerdict, ImportRecord, MonthSummary, Procurement, Statement, StatementImport, StoredFile } from '../types'
import { everyMinute, keys, between } from './shared'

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
