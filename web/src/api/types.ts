// API contract. Hand-written until the API publishes an OpenAPI description.

export type Role = 'Resident' | 'Counselor' | 'DeputyManager' | 'Staff' | 'Manager'

export const employeeFunctions = ['Caretaker', 'Cleaning', 'Doorman'] as const
export type EmployeeFunction = (typeof employeeFunctions)[number]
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
  /** The condos the lines name that the building does not have yet; saving creates them only when confirmed. */
  newParts?: string[]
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
  /** The address the codes to sign in go to. */
  email: string
  /** The phone that recognizes the person on WhatsApp in this building, as digits with the country code, or null. */
  phone: string | null
  /** Every building the person belongs to. The current one is not here when an administrator entered it. */
  condos: PersonCondo[]
  /** Whether the person has a password to sign in with. */
  hasPassword: boolean
}

/** A building the person belongs to, with their role in it. */
export interface PersonCondo {
  id: string
  name: string
  role: string
}

/** The ways of signing in the server offers. */
export interface SignInOptions {
  /** The public client ID of the application at Google, or null when signing in with Google is off. */
  googleClientId: string | null
  /** Whether the server sends a code by e-mail. */
  emailCode: boolean
  /** The Services ID the site gives to Apple, or null when signing in with Apple is off. */
  appleClientId: string | null
  /** The app ID the site gives to Facebook, or null when signing in with Facebook is off. */
  facebookAppId: string | null
  /** Whether the server sends a link to create or change the password, which needs e-mail and the address of the site. */
  passwordLink: boolean
}

export interface Session {
  token: string
  expiresAt: string
  /** Absent in the session of an administrator, which belongs to no building. */
  condoId: string | null
  role: string
  /** The device remembered on this sign-in, with the token that renews the session; given only once. */
  device?: { id: string; token: string } | null
}

/** A device on which the person stays signed in to the building, as the list of the account shows it. */
export interface RememberedDevice {
  id: string
  /** The browser and system, such as "Chrome · Android"; empty when the browser said nothing known. */
  name: string
  createdAt: string
  lastUsedAt: string
  expiresAt: string
}

/** One building in the list of the administrator. */
export interface AdminCondo {
  id: string
  name: string
  createdAt: string
  managers: string[]
  people: number
  units: number
  /** What the model cost the building this month, in reais. */
  aiSpentThisMonth: number
  /** What the conversation cost per question answered this month, in reais; null when none was answered. */
  aiCostPerAnswer: number | null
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

export interface EmployeeContact {
  id: string
  name: string
  phone: string | null
  jobFunction: EmployeeFunction
}

export interface EmployeeDetails extends EmployeeContact {
  email: string
  unitId: string | null
  showContact: boolean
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
  /** Reports something that cannot wait; the team marks and unmarks it. */
  urgent: boolean
  /** When the team was alerted by e-mail that the request is urgent, by the server clock. */
  alertedAt: string | null
}

/** The last message of a request, as a line of the list shows it. */
export interface TicketLastMessage {
  fromTeam: boolean
  mine: boolean
  /** The first name of the colleague who wrote it; only the team receives it. */
  authorName: string | null
  /** The start of the text, in one line. */
  excerpt: string
  at: string
}

/** One request in the list: who opened it and the units come only to the team. */
export interface TicketLine {
  ticket: Ticket
  openerName: string | null
  units: { part: string; block: string; number: string }[]
  lastMessage: TicketLastMessage | null
}

/** One stretch of the list of requests. */
export interface TicketPage {
  /** How many requests the list holds, with the status asked for. */
  total: number
  /** How many requests each status holds under the other filters. */
  counts: { all: number; open: number; answered: number; resolved: number }
  items: TicketLine[]
  /** The protocol number that brings the next stretch, or null at the end. */
  next: number | null
}

export type TicketOrder = 'Priority' | 'Newest' | 'Oldest'
export type OpenedWithin = 'Last30Days' | 'Last3Months' | 'ThisYear'

/** Who wrote a message of a request: the person who opened it, the team or the assistant. */
export type MessageOrigin = 'Person' | 'Team' | 'Assistant'

export interface TicketMessage {
  id: string
  origin: MessageOrigin
  mine: boolean
  /** Who wrote it: always sent for the team's answers, sent only to the team for the person's, never for the assistant's. */
  authorName: string | null
  /** The role of who answered for the team, as it was when the answer was sent. */
  authorRole: string | null
  body: string
  at: string
}

export type TicketEventKind = 'Opened' | 'OpenedUrgent' | 'TeamAlerted' | 'FirstResponse' | 'MarkedUrgent' | 'UnmarkedUrgent' | 'Resolved' | 'Reopened'

/** Something that happened to a request, other than a message. */
export interface TicketEvent {
  kind: TicketEventKind
  at: string
  /** Who did it; null when the system did. */
  actorName: string | null
  /** Done in the conversation with the assistant, outside the site. */
  throughAssistant: boolean
}

export interface TicketDetails {
  ticket: Ticket
  messages: TicketMessage[]
  /** Photos and documents the person sent, for instance by WhatsApp. */
  attachments?: TicketAttachment[]
  /** What happened to the request; only the team receives it. */
  events?: TicketEvent[] | null
}

export interface TicketAttachment {
  id: string
  fileName: string
  contentType: string
  size: number
  at: string
  /** Who sent it: the person who opened the request or the team. */
  origin?: MessageOrigin
  mine?: boolean
}

/** The first and the last day a number is counted over, both included, as YYYY-MM-DD. */
export interface DayRange {
  from: string
  to: string
}

export interface TicketSummary extends Partial<DayRange> {
  month: string
  targetHours: number
  opened: number
  onTime: number
  late: number
  running: number
  overdue: number
  onTimePercent: number | null
  /** The same counts for the period before; nothing when no request was opened in it. */
  previous?: (DayRange & { opened: number; onTime: number; late: number; running: number; overdue: number; onTimePercent: number | null }) | null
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

export type ObligationCategory = 'License' | 'Inspection' | 'Insurance' | 'Maintenance' | 'Assembly' | 'Other'
export type ObligationState = 'Ok' | 'DueSoon' | 'Overdue' | 'Closed' | 'Pending'
/** Where the demand for an item of the obligation catalog comes from: a law, a technical standard or a market practice. */
export type CatalogSource = 'Law' | 'Standard' | 'Practice'

export interface Completion {
  id: string
  doneOn: string
  /** The due date when it was done; null when the obligation had none yet. */
  dueDate: string | null
  onTime: boolean | null
  /** Who did the service; null in a record made before it was asked, or for a deadline that had no date yet. */
  company: string | null
  note: string
  /** The proof; null when there is none or it was removed from the documents. */
  documentId: string | null
  /** The name of the file of the proof. */
  fileName: string | null
  /** The name of who recorded it; null for who is not of the team. */
  recordedBy: string | null
}

export interface Obligation {
  id: string
  title: string
  category: ObligationCategory
  /** Null while the obligation is still to be dated. */
  dueDate: string | null
  recurrenceMonths: number
  /** How many days before the due date it counts as due soon and the team is reminded. */
  leadDays: number
  notes: string
  state: ObligationState
  lastDoneOn: string | null
  cancelReason: string | null
  /** The key of the item of the catalog it came from. */
  catalogKey: string | null
  source: CatalogSource | null
  /** The law or standard behind it, when it came from the catalog. */
  basis: string | null
  completions: Completion[]
}

export interface Obligations {
  open: number
  overdue: number
  dueSoon: number
  /** The open obligations still to be dated. */
  pending: number
  items: Obligation[]
}

/** What a building has that decides which items of the obligation catalog apply to it. */
export type Equipment = 'Elevator' | 'PipedGas' | 'Generator' | 'Pool' | 'OwnStaff'

/** An item of the obligation catalog as the building sees it. */
export interface CatalogItem {
  key: string
  title: string
  category: ObligationCategory
  /** Zero for an item done once, when a new building starts. */
  recurrenceMonths: number
  leadDays: number
  source: CatalogSource
  basis: string
  stage: 'Recurring' | 'Setup'
  requires: Equipment[]
  /** Whether the building has what the item needs. */
  applies: boolean
  chosenByDefault: boolean
  /** Whether the building already has it open in its agenda. */
  inAgenda: boolean
  /** Why it was last cancelled, while it is not in the agenda. */
  cancelReason: string | null
}

export interface BuildingProfile {
  hasElevator: boolean
  hasPipedGas: boolean
  hasGenerator: boolean
  hasPool: boolean
  /** Whether the condo hires employees of its own, which brings the labour programs. */
  hasOwnStaff: boolean
  /** Whether the first steps of the building are done; read only. */
  onboarded: boolean
}

export interface Notice {
  id: string
  title: string
  body: string
  publishedAt: string
  attachments?: NoticeAttachment[]
  /** How the sending by WhatsApp went. Only the team receives it, and only after the sending finished. */
  delivery?: NoticeDelivery | null
  /** The name of who published it. Only the team receives it. */
  publishedBy?: string | null
  /** False while the notice waits for the time chosen for it. Only the team receives a notice that waits. */
  sent?: boolean
  /** The time chosen for the notice to go out, when one was chosen. */
  scheduledFor?: string | null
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
  /** People the whole notice was sent to by e-mail: who has no phone, who WhatsApp refused and who got only part of it there. */
  emailed: number
  /** People the e-mail could not be sent to. */
  emailFailed: number
  /** People who got the notice by no way at all. */
  missed: number
}

/** Who a notice sent now would go to, counted by the rule of the sending. */
export interface NoticeReach {
  byPhone: number
  noPhone: number
  /** People the whole notice goes to by e-mail. Zero when the server cannot send e-mail. */
  byEmail: number
  /** Whether the server can send e-mail. When it cannot, who has no phone does not get the notice. */
  emailOn: boolean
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
  reading: 'NotRead' | 'Waiting' | 'Ready' | 'Failed' | 'NoText'
}

/** What an ask the assistant answered alone was about; `Other` is what it answered before the topic was recorded. */
export type ChatTopic = 'BuildingQuestion' | 'Booking' | 'DocumentsAndNotices' | 'Other'

export interface ConversationSummary extends Partial<DayRange> {
  days: number
  people: number
  messages: number
  /** The asks the assistant answered without the team, each ask counted once by how it ended. */
  answered: number
  /** The asks that found nothing registered. */
  noAnswer: number
  /** The asks that ended in a request for the team. */
  requestsOpened: number
  unanswered: { id?: string; userId: string; text: string; at: string }[]
  /** The asks that ended in the period. */
  asks?: number
  /** What the answered asks were about, always the same topics in the same order. */
  answeredByTopic?: { topic: ChatTopic; count: number }[]
  /** The same counts for the period before; nothing when nobody wrote in it. */
  previous?: (DayRange & { people: number; messages: number; answered: number; noAnswer: number; requestsOpened: number; asks: number }) | null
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
  from?: string
  to?: string
  /** The requests of the period before; nothing when none was opened or resolved in it. */
  previous?: (DayRange & { opened: number; resolved: number; averageResolutionHours: number | null }) | null
}

/** How something asked to the assistant ended: it answered, it found nothing registered, or a request was opened for the team. */
export type ChatOutcome = 'Answered' | 'NoAnswer' | 'RequestOpened'

export interface Conversation {
  userId: string
  /** When the last message was written, by the person or by the assistant. */
  lastAt: string
  asked: number
  /** The last message the person wrote; empty when it had no text, such as an audio. */
  lastText: string
  /** How the last ask that ended did; null while none ended. */
  lastOutcome: ChatOutcome | null
}

export interface ConversationList {
  items: Conversation[]
  /** How many conversations of the building have an ask the assistant could not answer, whatever the filters. */
  noAnswer: number
  /** The asks that ended in the current month and how many of them the assistant answered without the team. */
  month: { from: string; to: string; asks: number; answered: number }
}

export interface ChatMessage {
  id: string
  fromPerson: boolean
  text: string
  files: number
  at: string
  fileName?: string | null
  isImage?: boolean
  /** How the ask ended, on the message of the person that ended it; a step in the middle of an ask has none. */
  outcome?: ChatOutcome | null
  /** The request the message opened; a message kept before this was recorded has none. */
  requestId?: string | null
  /** The protocol number of that request, while it exists. */
  requestNumber?: number | null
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
  /** Why a booking was refused or cancelled without the team deciding on it: another one was confirmed, it was not drawn, the area was removed or closed, or who booked left the building. */
  cause?: 'None' | 'OtherConfirmed' | 'NotDrawn' | 'AreaRemoved' | 'AreaClosed' | 'PersonLeft'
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

/** How an area stands now by the clock of the building; `at` is the time that changes it, as HH:mm, when there is one. */
export interface AreaStatus {
  state: 'MissingHours' | 'Open' | 'OpensLater' | 'ClosedToday' | 'ClosedUntil'
  at: string | null
  /** The last day the area is closed, when it is closed for a while. */
  until?: string | null
}

/** The days an area is closed for a while, both closed; `reason` is empty when the team gave none. */
export interface AreaClosure {
  firstDay: string
  lastDay: string
  reason: string
}

/** The hours an area is open on one day of the week, as HH:mm; closing at or before the opening is on the next day. */
export interface AreaDay {
  day: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday'
  opens: string
  closes: string
}

export interface CommonArea {
  id: string
  name: string
  /** The hours as a text, from before they were told day by day; what is told while `schedule` is empty. */
  hours: string
  /** The hours day by day, from Monday to Sunday. A day that is not here is a day the area is closed. */
  schedule?: AreaDay[]
  status?: AreaStatus
  /** The closure of the area that is going on or the next one to start, when there is one. */
  closure?: AreaClosure | null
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
  AuditRead: 'audit:read',
  ConversationsRead: 'conversations:read',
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

/** Who provides the management service, as the report of the month shows it. */
export interface Brand {
  /** The name of the company or of the professional manager; null when there is none. */
  name: string | null
  /** The logo, a JPEG, PNG or WebP image; null when there is none. */
  logo: { id: string; fileName: string; contentType: string; size: number } | null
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

/** The kinds of thing whose changes the audit shows, by the names the server gives them. */
export type ChangedKind =
  | 'AreaClosure' | 'BuildingInfo' | 'BuildingProfile' | 'CommitmentMark' | 'CommonArea' | 'Condo' | 'CustomCommitment' | 'Document' | 'DrawDate'
  | 'Employee' | 'FindingReview' | 'LedgerEntry' | 'Membership' | 'Notice' | 'Obligation' | 'ObligationCompletion' | 'Occupancy' | 'Poll'
  | 'Procurement' | 'Quote' | 'Reservation' | 'ServiceBrand' | 'ServiceContract' | 'StatementImport' | 'StoredFile' | 'Survey'
  | 'Ticket' | 'Unit' | 'User' | 'Visit' | 'VisitPhoto'

/** One value that changed; null is a value that was not there. */
export interface FieldChange {
  field: string
  before: string | number | boolean | null
  after: string | number | boolean | null
}

/** What the audit is asked for: a page of what a period, who did it and a search leave. */
export interface AuditQuery {
  page: number
  /** The first and the last day, as YYYY-MM-DD; without them there is no limit on that side. */
  from?: string
  to?: string
  /** The roles of who did it; empty for anyone. */
  roles: readonly string[]
  /** The text searched in every record. */
  q: string
}

/** A page of the audit and how many records the filters leave in all. */
export interface AuditList<T> {
  total: number
  items: T[]
}

/** Who acted, as the audit records it: a role of the building, an administrator of the service, or the system itself. */
export type AuditRole = Role | 'Admin' | 'System'

/** One line of the audit: what one action did to the things of one kind, with who did it and from where. */
export interface RecordedChange {
  id: string
  /** The number shared by everything the same action changed; null in a record older than the number. */
  actionId: string | null
  /** Null when the system itself made the change. */
  actorUserId: string | null
  actorName: string | null
  /** The role held when the change was made; null when it is not known. */
  actorRole: AuditRole | null
  source: string
  entity: ChangedKind
  /** The thing changed; null when the line is about several. */
  entityId: string | null
  action: 'Added' | 'Modified' | 'Deleted'
  /** How many things the line is about; with more than one there is no subject, person or fields. */
  count: number
  /** Whether the thing was removed, then or later, so it can no longer be opened. */
  removed: boolean
  /** The name the thing had after the change, or null when it has none. */
  subject: string | null
  /** The person the change is about, or null when it is about nobody. */
  personName: string | null
  /** Each value changed by an edit; for what was created or removed, only the main ones. */
  fields: FieldChange[]
  at: string
}

/** One read of personal data: who opened which fields of which resource, and from where. */
export interface AccessLogEntry {
  id: string
  /** Null when the system itself read the data. */
  actorUserId: string | null
  actorName: string | null
  /** The role held at the moment of the read; null when it is not known. */
  actorRole: AuditRole | null
  /** Where the read came from: api (the site), conversation (WhatsApp), the name of a job, or system. */
  source: string
  /** The kind of resource, such as condo or member. */
  resource: string
  resourceId: string
  /** The person whose data was read; null when the read is not about one person. */
  resourceName: string | null
  /** The fields read, separated by commas, such as admin_entry or email,phone. */
  fields: string
  /** How many times the same person opened the same thing in that day; the line is the last of them. */
  times: number
  at: string
}

/** What a vote of a poll stands for: one per unit, or one per person. */
export type PollCounting = 'Unit' | 'Person'

export interface PollOption {
  id: string
  text: string
}

/** The count of a poll that can be shown: only with at least five people behind it. */
export interface PollResult {
  /** Whether the poll is still open, so the latest votes may not be in the count yet. */
  partial: boolean
  votes: number
  /** The votes of each option, in the order of the options. */
  counts: number[]
}

/** A vote the reader can give: for one of their units, or their own. */
export interface MyVote {
  voterId: string
  voted: boolean
  /** The option, only when the reader is who chose it: people of the same unit do not see each other's vote. */
  optionId: string | null
}

/** A question of the team to the whole building, as one person sees it. */
export interface Poll {
  id: string
  question: string
  explanation: string
  counting: PollCounting
  ownersOnly: boolean
  openedAt: string
  /** The last day of the vote, as YYYY-MM-DD; it closes at 20:00 of this day in Brasília. */
  lastDay: string
  endsAt: string
  isOpen: boolean
  closedAt: string | null
  options: PollOption[]
  /** How many units or people voted, as the poll counts. */
  voted: number
  /** How many units or people can vote, the ones that voted included. */
  voters: number
  /** Null while fewer than five people are behind the count. */
  result: PollResult | null
  /** Empty when the reader cannot vote in this poll. */
  mine: MyVote[]
}

/** Who voted and who did not, as units or people, without what anybody chose. */
export interface PollTurnout {
  voted: string[]
  missing: string[]
  /** The units nobody can vote for yet. */
  unitsWithoutVoter: string[]
}

/** How a building calls its constructions. */
export type BlockWord = 'Block' | 'Tower'

/** One of the condos that share a building, such as the residential and the commercial ones. */
export type BuildingPart = { id: string; name: string; units: number }

/** How the building is laid out: its condos, in the order the team gave them, and how it calls its towers. */
export type UnitLayout = { blockWord: BlockWord; parts: BuildingPart[]; units: number }

/** A unit on the map of its tower: the line it is drawn on, how many people it has and whether a phone is missing. */
export type MapUnit = { id: string; number: string; group: string; people: number; missingPhone: boolean }

/** One tower of the building, unit by unit, with the counts of the whole building. No name comes with it. */
export type UnitMap = {
  blockWord: BlockWord
  parts: string[]
  counts: { all: number; empty: number; missingPhone: number }
  part: string
  blocks: string[]
  block: string
  units: MapUnit[]
}

/** What narrows the units of the building to the ones that lack something. */
export type UnitFilter = 'Empty' | 'MissingPhone'

export type CardPerson = { userId: string; name: string; kind: ResidentKind; livesHere: boolean; missingPhone: boolean }

/** A unit with the names of its people, as a floor, a filter or a search lists it. */
export type UnitCard = { id: string; part: string; block: string; number: string; people: CardPerson[] }

/** One page of the units found, sixty at a time. */
export type UnitCards = { total: number; units: UnitCard[] }

export type UnitPerson = { userId: string; name: string; kind: ResidentKind; livesHere: boolean; phone: string | null; email: string; role: Role }

/** One unit with its people and their contacts. */
export type UnitDetails = { id: string; part: string; block: string; number: string; people: UnitPerson[] }

/** What leaving a unit does to a person: they leave the building too, or stay by another unit or by their role. */
export type UnitExit = { access: 'Lost' | 'OtherUnit' | 'Role'; bookings: number }

/** A range of units as the team types it. */
export type UnitRange = { part: string; blocks: string; first: string; last: string; mode: 'Floor' | 'Sequence' | ''; missing: string }

/** What a range of units creates, floor by floor and tower by tower. */
export type UnitPlan = {
  canChooseMode: boolean
  mode: 'Floor' | 'Sequence'
  floors: { floor: number | null; first: string | null; last: string | null; count: number }[]
  blocks: { block: string; fresh: number; existing: number }[]
  fresh: number
  existing: number
  outside: string[]
}
