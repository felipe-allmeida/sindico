// The accounts: statements, entries, receipts, hirings and the import of the bank statement.
import type { DayRange } from './shared'

export type IncomeCategory = 'Fees' | 'Fines' | 'Rentals' | 'OtherIncome'

export type ExpenseCategory =
  | 'Staff' | 'Utilities' | 'Maintenance' | 'Cleaning' | 'Security' | 'Administration' | 'Insurance' | 'Taxes' | 'Works' | 'OtherExpense'

export type EntryCategory = IncomeCategory | ExpenseCategory

export interface Entry {
  id: string
  date: string
  /** The part of the building the entry belongs to; empty for the general account. */
  account: string
  description: string
  kind: 'Income' | 'Expense'
  category: EntryCategory
  amountCents: number
  supplier: string | null
  receiptFileId: string | null
  recordedAt: string
  voided: boolean
  voidReason: string | null
  /** The month the entry refers to, as YYYY-MM, when the statement it came from says so. */
  competenceMonth?: string | null
  /** Whether the entry came from a statement of the administrator. */
  imported?: boolean
}

export type ImportLineStatus = 'New' | 'Repeated' | 'Invalid'

export interface ImportLine {
  number: number
  date: string
  description: string
  supplier: string | null
  competenceMonth: string | null
  kind: 'Income' | 'Expense'
  category: EntryCategory
  amountCents: number
  status: ImportLineStatus
  /** Why the line is left out, already in the language of the person. */
  error: string | null
}

/** What a statement file holds and what importing it records; `id` is empty while it is only a preview. */
export interface StatementImport {
  id: string | null
  fileName: string
  account: string
  /** The account written inside the file, when it names one. */
  fileAccount: string | null
  /** Which book the file is about. Of the reserve fund only the balance is kept. */
  book: 'CurrentAccount' | 'ReserveFund' | 'Other'
  /** How many lines the file has, whether or not they become entries. */
  fileLines: number
  /** The balance the file opens with, when it says so. */
  openingBalanceCents: number | null
  /** The balance the month before closed with, from the statement already imported, or null when there is none. */
  previousClosingCents: number | null
  firstDate: string
  lastDate: string
  new: number
  repeated: number
  invalid: number
  incomeCents: number
  expenseCents: number
  closingBalanceCents: number | null
  reserveFundCents: number | null
  eventsFundCents: number | null
  delinquencyCents: number | null
  lines: ImportLine[]
}

export interface ImportRecord {
  id: string
  account: string
  fileName: string
  firstDate: string
  lastDate: string
  entries: number
  importedAt: string
}

export type FindingKind = 'Duplicate' | 'AboveAverage' | 'PartsInMaintenance' | 'OutOfCompetence'

export type FindingVerdict = 'Cleared' | 'Problem'

/** Something in the month that departs from the usual, with what the team said about it. */
export interface Finding {
  key: string
  kind: FindingKind
  account: string
  amountCents: number
  /** The average of the months before, for an expense above the average. */
  referenceCents: number | null
  /** The month the expense refers to, as YYYY-MM, for an expense outside its month. */
  competenceMonth: string | null
  entries: Entry[]
  verdict: FindingVerdict | null
  note: string
  reviewedAt: string | null
}

export interface CategoryChange {
  category: ExpenseCategory
  cents: number
  previousCents: number
}

export interface MonthSummary {
  month: string
  accounts: string[]
  incomeCents: number
  expenseCents: number
  resultCents: number
  entries: number
  /** The totals of the month before, or nothing when it has no entry. */
  previous: { incomeCents: number; expenseCents: number } | null
  topExpenses: Entry[]
  changes: CategoryChange[]
  /** Only who records the accounts reads the findings; for everyone else it is empty. */
  findings: Finding[] | null
}

/** Where an account stands, as the last statement that informed each number says; empty means not informed. */
export interface AccountPosition {
  account: string
  balanceCents: number | null
  balanceOn: string | null
  reserveFundCents: number | null
  eventsFundCents: number | null
  delinquencyCents: number | null
}

export interface FinancePanel {
  accounts: AccountPosition[]
  lastImportAt: string | null
}

export interface Statement {
  month: string
  incomeCents: number
  expenseCents: number
  resultCents: number
  expenses: number
  withReceipt: number
  receiptPercent: number | null
  /** The parts whose accounts this person reads, besides the general one. */
  accounts: string[]
  entries: Entry[]
  /** What the units of each account paid, summed. Only who records the accounts reads each payment. */
  unitPayments?: { account: string; count: number; cents: number }[]
  /** The first and the last day of the entries. */
  from?: string
  to?: string
  /** The totals of the period before; nothing when it has no entry the person reads. */
  previous?: (DayRange & { incomeCents: number; expenseCents: number; resultCents: number }) | null
}

export interface Quote {
  id: string
  supplier: string
  amountCents: number
  notes: string
  fileId: string | null
  addedAt: string
}

export interface Procurement {
  id: string
  title: string
  description: string
  status: 'Collecting' | 'Decided'
  createdAt: string
  requiredQuotes: number
  chosenQuoteId: string | null
  justification: string | null
  decidedAt: string | null
  quotes: Quote[]
}

export interface StoredFile {
  id: string
  name: string
  contentType: string
  size: number
}
