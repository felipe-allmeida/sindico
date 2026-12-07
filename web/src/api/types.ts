// API contract. Hand-written until the API publishes an OpenAPI description.

export type Role = 'Resident' | 'Counselor' | 'Staff' | 'Manager'
export type ResidentKind = 'Owner' | 'Tenant' | 'Dweller'

export interface Me {
  userId: string
  name: string
  condoId: string
  condoName: string
  role: string
  permissions: string[]
}

export interface Session {
  token: string
  expiresAt: string
  condoId: string
  role: string
}

export interface Dashboard {
  units: number
  unitsWithoutResident: number
  residents: number
}

export interface Member {
  userId: string
  name: string
  email: string
  role: Role
}

export interface UnitResident {
  userId: string
  kind: ResidentKind
}

export interface Unit {
  id: string
  block: string
  number: string
  residents: UnitResident[]
}

export interface MyUnit {
  id: string
  block: string
  number: string
  kind: ResidentKind
}

export type TicketStatus = 'Open' | 'Answered' | 'Resolved'
export type TicketCategory = 'Maintenance' | 'Billing' | 'Neighbors' | 'CommonAreas' | 'Documents' | 'Other'
export type ResponseState = 'Running' | 'Overdue' | 'OnTime' | 'Late'

export interface Ticket {
  id: string
  subject: string
  category: TicketCategory
  status: TicketStatus
  openedByUserId: string
  openedAt: string
  responseDueAt: string
  firstResponseAt: string | null
  resolvedAt: string | null
  responseState: ResponseState
}

export interface TicketMessage {
  id: string
  fromTeam: boolean
  mine: boolean
  body: string
  at: string
}

export interface TicketDetails {
  ticket: Ticket
  messages: TicketMessage[]
}

export interface TicketSummary {
  month: string
  targetHours: number
  opened: number
  onTime: number
  late: number
  running: number
  overdue: number
  onTimePercent: number | null
}

export type IncomeCategory = 'Fees' | 'Fines' | 'Rentals' | 'OtherIncome'
export type ExpenseCategory =
  | 'Staff' | 'Utilities' | 'Maintenance' | 'Cleaning' | 'Security' | 'Administration' | 'Insurance' | 'Taxes' | 'Works' | 'OtherExpense'
export type EntryCategory = IncomeCategory | ExpenseCategory

export interface Entry {
  id: string
  date: string
  description: string
  kind: 'Income' | 'Expense'
  category: EntryCategory
  amountCents: number
  supplier: string | null
  receiptFileId: string | null
  recordedAt: string
  voided: boolean
  voidReason: string | null
}

export interface Statement {
  month: string
  incomeCents: number
  expenseCents: number
  resultCents: number
  expenses: number
  withReceipt: number
  receiptPercent: number | null
  entries: Entry[]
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

export type ObligationCategory = 'License' | 'Inspection' | 'Insurance' | 'Maintenance' | 'Assembly' | 'Other'
export type ObligationState = 'Ok' | 'DueSoon' | 'Overdue' | 'Closed'

export interface Completion {
  id: string
  doneOn: string
  dueDate: string
  onTime: boolean
  note: string
  documentId: string | null
}

export interface Obligation {
  id: string
  title: string
  category: ObligationCategory
  dueDate: string
  recurrenceMonths: number
  notes: string
  state: ObligationState
  lastDoneOn: string | null
  cancelReason: string | null
  completions: Completion[]
}

export interface Obligations {
  open: number
  overdue: number
  dueSoon: number
  items: Obligation[]
}

export interface Notice {
  id: string
  title: string
  body: string
  publishedAt: string
}

export type DocumentCategory = 'Minutes' | 'Rules' | 'Reports' | 'Insurance' | 'Contracts' | 'Accounts' | 'Other'

export interface BuildingDocument {
  id: string
  title: string
  category: DocumentCategory
  fileName: string
  contentType: string
  size: number
  uploadedAt: string
}

export const Permission = {
  BuildingRead: 'building:read',
  BuildingWrite: 'building:write',
  FinanceRead: 'finance:read',
  FinanceWrite: 'finance:write',
  TicketsOpen: 'tickets:open',
  TicketsHandle: 'tickets:handle',
  UnitsRead: 'units:read',
  UnitsWrite: 'units:write',
  MembersRead: 'members:read',
  MembersManage: 'members:manage',
} as const
