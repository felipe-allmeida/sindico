// API contract. Hand-written until the API publishes an OpenAPI description.

export type Role = 'Resident' | 'Counselor' | 'Staff' | 'Manager'
export type ResidentKind = 'Owner' | 'Tenant' | 'Dweller' | 'Operator'

/** What was found wrong or doubtful in a line of an imported roster; the first four keep the roster from being saved. */
export type RosterProblem =
  | 'NumberRequired' | 'LabelTooLong' | 'NameRequired' | 'InvalidEmail'
  | 'NoEmail' | 'InvalidPhone' | 'PhoneTaken' | 'UnknownKind' | 'Repeated' | 'Unsure' | 'Unverified'

/** One line of a roster as it is sent to be checked or saved: a unit and, when there is one, a person linked to it. */
export interface RosterEntry {
  part: string
  block: string
  number: string
  name: string
  /** How the person relates to the unit, or empty when the file does not say; the person then enters as owner. */
  kind: ResidentKind | ''
  email: string
  phone: string
  /** What the automatic reading was unsure about in this line. */
  note: string
  /** Whether the e-mail or the phone was not found in the file as written. */
  unverified: boolean
}

/** A line of a roster after the API checked it against the building. */
export interface RosterLine extends RosterEntry {
  unitExists: boolean
  /** What happens to the person: none in the line, left out for lack of e-mail, new in the building or already in it. */
  person: 'None' | 'LeftOut' | 'New' | 'Known'
  linkExists: boolean
  problems: RosterProblem[]
  blocked: boolean
}

export interface Roster {
  /** How the lines were taken from the file: straight from the columns, or by the language model. */
  source: 'Table' | 'Model' | null
  lines: RosterLine[]
}

export interface RosterOutcome {
  unitsCreated: number
  unitsExisting: number
  peopleAdded: number
  peopleKnown: number
  linksCreated: number
  linksExisting: number
  peopleLeftOut: number
}

export interface Me {
  userId: string
  name: string
  condoId: string
  condoName: string
  role: string
  permissions: string[]
}

/** The ways of signing in the server offers. */
export interface SignInOptions {
  /** The public client ID of the application at Google, or null when signing in with Google is off. */
  googleClientId: string | null
  emailCode: boolean
}

export interface Session {
  token: string
  expiresAt: string
  /** Absent in the session of an administrator, which belongs to no building. */
  condoId: string | null
  role: string
}

/** One building in the list of the administrator. */
export interface AdminCondo {
  id: string
  name: string
  createdAt: string
  managers: string[]
  people: number
  units: number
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
  /** The phone that recognizes the person on WhatsApp, as digits with the country code, or null. */
  phone: string | null
}

export interface UnitResident {
  userId: string
  kind: ResidentKind
}

export interface Unit {
  id: string
  /** The condo of the building the unit is in (residential, commercial, parking); empty in a single condo. */
  part: string
  block: string
  number: string
  residents: UnitResident[]
}

export interface MyUnit {
  id: string
  part: string
  block: string
  number: string
  kind: ResidentKind
}

export type TicketStatus = 'Open' | 'Answered' | 'Resolved'
export type TicketCategory = 'Maintenance' | 'Billing' | 'Neighbors' | 'CommonAreas' | 'Documents' | 'Other'
export type ResponseState = 'Running' | 'Overdue' | 'OnTime' | 'Late'

export interface Ticket {
  id: string
  number: number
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
  /** Photos and documents the person sent, for instance by WhatsApp. */
  attachments?: TicketAttachment[]
}

export interface TicketAttachment {
  id: string
  fileName: string
  contentType: string
  size: number
  at: string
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
  attachments?: NoticeAttachment[]
  /** How the sending by WhatsApp went. Only the team receives it, and only after the sending finished. */
  delivery?: NoticeDelivery | null
}

export interface NoticeAttachment {
  id: string
  fileName: string
  contentType: string
  size: number
}

export interface NoticeDelivery {
  sent: number
  waiting: number
  failed: number
  noPhone: number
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
  /** Whether the WhatsApp assistant may answer residents from this document. */
  useInAnswers: boolean
  reading: 'NotRead' | 'Waiting' | 'Ready' | 'Failed'
}

export interface ConversationSummary {
  days: number
  people: number
  messages: number
  answered: number
  noAnswer: number
  requestsOpened: number
  unanswered: { userId: string; text: string; at: string }[]
}

export interface TicketOverview {
  days: number
  stalledDays: number
  stalled: number
  oldest: { id: string; number: number; subject: string; status: TicketStatus; openedAt: string }[]
  opened: number
  byCategory: { category: TicketCategory; count: number }[]
  resolved: number
  averageResolutionHours: number | null
}

export interface Conversation {
  userId: string
  lastAt: string
  asked: number
}

export interface ChatMessage {
  id: string
  fromPerson: boolean
  text: string
  files: number
  at: string
  fileName?: string | null
  isImage?: boolean
}

export interface AreaShift {
  name: string
  start: string
  end: string
}

/** How an area is booked: not at all, with the team (by day or by shift), or in a tool outside this system. */
export interface AreaBooking {
  mode: 'None' | 'Team' | 'Elsewhere'
  period: 'Day' | 'Shift'
  shifts: AreaShift[]
  link: string
  notes: string
  /** Whether the team confirms each booking made with it; when not, a free slot is confirmed at once. */
  needsApproval?: boolean
  /** How many bookings one person can hold in the area in a calendar month; none for no limit. */
  maxPerMonth?: number | null
}

/** The booking of a common area by one person. `shift` is empty when it takes the whole day. */
export interface Reservation {
  id: string
  areaId: string
  areaName: string
  userId: string
  date: string
  shift: string
  shiftHours: string
  note: string
  status: 'Pending' | 'Confirmed' | 'Refused' | 'Cancelled'
  answer: string
  createdAt: string
  mine: boolean
  /** Why a refused booking gave way: another one was confirmed, or it was not drawn. */
  cause?: 'None' | 'OtherConfirmed' | 'NotDrawn'
}

/** A day or shift of an area that someone holds, or that people wait for when `waiting` is true. */
export interface TakenSlot {
  date: string
  shift: string
  waiting?: boolean
}

/** A day on which an area is given by a draw among who asked. `entries` is told only to the team. */
export interface Draw {
  id: string
  areaId: string
  areaName: string
  date: string
  title: string
  open: boolean
  entries: number | null
}

export interface CommonArea {
  id: string
  name: string
  hours: string
  capacity: number | null
  needsBooking: boolean
  booking?: AreaBooking
  rules: string
  photos?: AreaPhoto[]
}

/** Something residents ask about the building. `topic` is set for the topics every building has. */
export interface BuildingInfo {
  id: string
  topic: string | null
  title: string
  text: string
  updatedAt: string
}

export interface AreaPhoto {
  id: string
  fileName: string
}

export const Permission = {
  BuildingRead: 'building:read',
  BuildingWrite: 'building:write',
  ServiceRead: 'service:read',
  ServiceWrite: 'service:write',
  FinanceRead: 'finance:read',
  FinanceWrite: 'finance:write',
  TicketsOpen: 'tickets:open',
  TicketsHandle: 'tickets:handle',
  UnitsRead: 'units:read',
  UnitsWrite: 'units:write',
  MembersRead: 'members:read',
  MembersManage: 'members:manage',
  ContractWrite: 'contract:write',
} as const

/** What the management service promised to the building. */
export type VisitPeriod = 'Week' | 'Month'

/** A commitment the system cannot measure, written by the manager. */
export interface CustomCommitment {
  id: string
  text: string
  /** How the manager marked it in the month asked for; null when it was not marked. */
  kept: boolean | null
}

export interface Contract {
  responseEnabled: boolean
  responseHours: number
  visitsEnabled: boolean
  /** The visits promised in each period. */
  visitsCount: number
  visitsPeriod: VisitPeriod
  receiptsEnabled: boolean
  quotesEnabled: boolean
  requiredQuotes: number
  obligationsEnabled: boolean
  custom: CustomCommitment[]
  /** Null while the terms are the default ones. */
  updatedAt: string | null
}

export type WeekState = 'Kept' | 'Missed' | 'Running' | 'Upcoming' | 'NotCounted'

export interface VisitPhoto {
  id: string
  fileName: string
  contentType: string
  size: number
}

export interface Visit {
  id: string
  date: string
  notes: string
  recordedAt: string
  voidReason: string | null
  photos: VisitPhoto[]
}

export interface VisitWeek {
  start: string
  end: string
  state: WeekState
  visits: number
}

export interface Visits {
  month: string
  weeks: VisitWeek[]
  kept: number
  missed: number
  keptPercent: number | null
  /** The visits promised in each period. */
  required: number
  period: VisitPeriod
  /** The visits made in the calendar month. */
  monthVisits: number
  items: Visit[]
}

export interface SurveyResult {
  /** The average score times ten: 43 is 4,3. */
  averageTenths: number | null
  satisfiedPercent: number | null
  /** How many answers each score got, from 1 to 5. */
  counts: number[]
}

export interface Survey {
  id: string
  title: string
  openedAt: string
  closedAt: string | null
  answers: number
  myScore: number | null
  myComment: string | null
  /** Null while the survey is open and the reader is not part of the team. */
  result: SurveyResult | null
}

export interface SurveyComment {
  score: number
  comment: string
}
