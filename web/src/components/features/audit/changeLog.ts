import { t } from '../../../i18n'
import { employeeFunctions } from '../../../api/types'
import type { ChangedKind, DocumentCategory, EntryCategory, FieldChange, ObligationCategory, RecordedChange, ResidentKind, TicketCategory, TicketStatus } from '../../../api/types'
import { features, type Feature } from '../../../app/features'
import { fullDate, timeOfDay, todayISO } from '../../../lib/dates'
import { accountLabel, categoryLabel, documentCategoryLabel, employeeFunctionLabel, entryCategoryLabel, kindLabel, obligationCategoryLabel, recurrenceLabel, roleLabel, ticketStatusLabel } from '../../../lib/labels'
import { formatCents } from '../../../lib/money'
import { actorOf, plain, type AuditLine } from './auditLine'

/** One datum of a change: its name and how it was before and is now; a side that had nothing is null. */
export interface ChangedValue {
  label: string
  before: string | null
  after: string | null
}

/** A change in words: the line of the audit and each value before and after. */
export interface ChangeLine extends AuditLine {
  values: ChangedValue[]
}

/** A screen of the menu, where a kind of thing is changed. */
type Screen = {
  label: () => string
  path: string
  /** The part of the site the screen belongs to; while it is off the screen is not offered and nothing links to it. */
  feature?: Feature
  kinds: readonly ChangedKind[]
  /** The address of one item, for the kinds that have a screen of their own. */
  item?: Partial<Record<ChangedKind, (id: string) => string>>
}

/** The screens of the menu and the kinds of thing each one changes, in the order of the menu. */
const screens = {
  tickets: { label: () => t('Requests'), path: '/tickets', kinds: ['Ticket'], item: { Ticket: (id) => `/tickets/${id}` } },
  notices: { label: () => t('Notices'), path: '/notices', kinds: ['Notice'] },
  polls: { label: () => t('Polls'), path: '/polls', kinds: ['Poll'] },
  commitments: { label: () => t('Commitments'), path: '/commitments', kinds: ['CustomCommitment', 'CommitmentMark', 'Obligation', 'ObligationCompletion', 'BuildingProfile', 'ServiceContract', 'ServiceBrand', 'Condo'] },
  accounts: { label: () => t('Accounts'), path: '/accounts', feature: 'accounts', kinds: ['LedgerEntry', 'StatementImport', 'FindingReview', 'StoredFile'] },
  procurements: { label: () => t('Hirings'), path: '/procurements', feature: 'procurements', kinds: ['Procurement', 'Quote'], item: { Procurement: (id) => `/procurements/${id}` } },
  visits: { label: () => t('Visits'), path: '/visits', feature: 'visits', kinds: ['Visit', 'VisitPhoto'] },
  survey: { label: () => t('Survey'), path: '/survey', feature: 'survey', kinds: ['Survey'] },
  documents: { label: () => t('Documents'), path: '/documents', feature: 'documents', kinds: ['Document'] },
  employees: { label: () => t('Employees'), path: '/employees', kinds: ['Employee'] },
  info: { label: () => t('Information'), path: '/info', kinds: ['BuildingInfo'] },
  areas: { label: () => t('Common areas'), path: '/areas', kinds: ['CommonArea', 'AreaClosure', 'DrawDate'], item: { CommonArea: (id) => `/areas/${id}` } },
  reservations: { label: () => t('Bookings'), path: '/reservations', kinds: ['Reservation'] },
  units: { label: () => t('Units'), path: '/units', kinds: ['Unit', 'Occupancy'] },
  people: { label: () => t('People'), path: '/people', kinds: ['Membership', 'User'] },
} satisfies Record<string, Screen>

const shown = (screen: Screen) => screen.feature === undefined || features[screen.feature]

const screenOf = (kind: string): Screen | undefined => Object.values<Screen>(screens).find((screen) => screen.kinds.some((k) => k === kind))

/** The screens a person can filter the changes by: those of the menu, in its order. */
export const changedScreens = (): { value: string; label: string }[] =>
  Object.entries<Screen>(screens).filter(([, screen]) => shown(screen)).map(([value, screen]) => ({ value, label: screen.label() }))

/** The kinds of thing a screen changes, as the server names them; none for a screen that does not exist. */
export const kindsOf = (screen: string): readonly ChangedKind[] => (screens as Record<string, Screen | undefined>)[screen]?.kinds ?? []

/** What is said of one kind of thing: that it was added, changed or removed, and how several of them are counted. */
type Words = { added: () => string; changed: () => string; removed: () => string; many: (count: number) => string }

const words: Record<ChangedKind, Words> = {
  AreaClosure: { added: () => t('Closed the area for a while'), changed: () => t('Changed the closure of the area'), removed: () => t('Removed the closure of the area'), many: (count) => t('{{count}} closures of areas', { count }) },
  BuildingInfo: { added: () => t('Added the information'), changed: () => t('Corrected the information'), removed: () => t('Removed the information'), many: (count) => t('{{count}} pieces of information', { count }) },
  BuildingProfile: { added: () => t('Told what the building has'), changed: () => t('Changed what the building has'), removed: () => t('Removed what the building has'), many: (count) => t('{{count}} facts of the building', { count }) },
  CommitmentMark: { added: () => t('Marked the commitment'), changed: () => t('Changed the mark of the commitment'), removed: () => t('Unmarked the commitment'), many: (count) => t('{{count}} marks of commitments', { count }) },
  CommonArea: { added: () => t('Added the area'), changed: () => t('Changed the area'), removed: () => t('Removed the area'), many: (count) => t('{{count}} common areas', { count }) },
  Condo: { added: () => t('Registered the condo'), changed: () => t('Changed the data of the condo'), removed: () => t('Removed the condo'), many: (count) => t('{{count}} condos', { count }) },
  CustomCommitment: { added: () => t('Added the commitment'), changed: () => t('Changed the commitment'), removed: () => t('Removed the commitment'), many: (count) => t('{{count}} commitments', { count }) },
  Document: { added: () => t('Added the document'), changed: () => t('Changed the document'), removed: () => t('Removed the document'), many: (count) => t('{{count}} documents', { count }) },
  DrawDate: { added: () => t('Set the draw'), changed: () => t('Changed the draw'), removed: () => t('Removed the draw'), many: (count) => t('{{count}} draws', { count }) },
  Employee: { added: () => t('Added the employee'), changed: () => t('Changed the data of'), removed: () => t('Removed the employee'), many: (count) => t('{{count}} employees', { count }) },
  FindingReview: { added: () => t('Reviewed a finding of the accounts'), changed: () => t('Changed the review of a finding'), removed: () => t('Removed the review of a finding'), many: (count) => t('{{count}} reviews of findings', { count }) },
  LedgerEntry: { added: () => t('Recorded the entry'), changed: () => t('Corrected the entry'), removed: () => t('Removed the entry'), many: (count) => t('{{count}} entries', { count }) },
  Membership: { added: () => t('Added to the building'), changed: () => t('Changed the bond of'), removed: () => t('Removed from the building'), many: (count) => t('{{count}} people', { count }) },
  Notice: { added: () => t('Sent the notice'), changed: () => t('Changed the notice'), removed: () => t('Removed the notice'), many: (count) => t('{{count}} notices', { count }) },
  Obligation: { added: () => t('Added the deadline'), changed: () => t('Changed the deadline'), removed: () => t('Removed the deadline'), many: (count) => t('{{count}} deadlines', { count }) },
  ObligationCompletion: { added: () => t('Recorded the deadline'), changed: () => t('Corrected the record of the deadline'), removed: () => t('Undid the record of the deadline'), many: (count) => t('{{count}} records of deadlines', { count }) },
  Occupancy: { added: () => t('Linked to the unit'), changed: () => t('Changed the bond with the unit'), removed: () => t('Unlinked from the unit'), many: (count) => t('{{count}} bonds with units', { count }) },
  Poll: { added: () => t('Opened the poll'), changed: () => t('Changed the poll'), removed: () => t('Removed the poll'), many: (count) => t('{{count}} polls', { count }) },
  Procurement: { added: () => t('Opened the hiring'), changed: () => t('Changed the hiring'), removed: () => t('Removed the hiring'), many: (count) => t('{{count}} hirings', { count }) },
  Quote: { added: () => t('Added the quote'), changed: () => t('Changed the quote'), removed: () => t('Removed the quote'), many: (count) => t('{{count}} quotes', { count }) },
  Reservation: { added: () => t('Asked for the booking'), changed: () => t('Changed the booking'), removed: () => t('Removed the booking'), many: (count) => t('{{count}} bookings', { count }) },
  ServiceBrand: { added: () => t('Set the brand of the report'), changed: () => t('Changed the brand of the report'), removed: () => t('Removed the brand of the report'), many: (count) => t('{{count}} brands of the report', { count }) },
  ServiceContract: { added: () => t('Registered the contract'), changed: () => t('Changed the contract'), removed: () => t('Removed the contract'), many: (count) => t('{{count}} contracts', { count }) },
  StatementImport: { added: () => t('Imported the statement'), changed: () => t('Changed the imported statement'), removed: () => t('Removed the imported statement'), many: (count) => t('{{count}} statements', { count }) },
  StoredFile: { added: () => t('Sent the file'), changed: () => t('Changed the file'), removed: () => t('Removed the file'), many: (count) => t('{{count}} files', { count }) },
  Survey: { added: () => t('Opened the survey'), changed: () => t('Changed the survey'), removed: () => t('Removed the survey'), many: (count) => t('{{count}} surveys', { count }) },
  Ticket: { added: () => t('Opened the request'), changed: () => t('Changed the request'), removed: () => t('Removed the request'), many: (count) => t('{{count}} requests', { count }) },
  Unit: { added: () => t('Added the unit'), changed: () => t('Corrected the unit'), removed: () => t('Removed the unit'), many: (count) => t('{{count}} units', { count }) },
  User: { added: () => t('Registered'), changed: () => t('Corrected the registration of'), removed: () => t('Removed the registration of'), many: (count) => t('{{count}} registrations', { count }) },
  Visit: { added: () => t('Recorded the visit'), changed: () => t('Changed the visit'), removed: () => t('Removed the visit'), many: (count) => t('{{count}} visits', { count }) },
  VisitPhoto: { added: () => t('Added the photo of the visit'), changed: () => t('Changed the photo of the visit'), removed: () => t('Removed the photo of the visit'), many: (count) => t('{{count}} photos of visits', { count }) },
}

/** A change of one kind that is said by what it means, when the fields that changed tell it. */
type Meaning = { field: string; to?: string; say: () => string }

/**
 * The edits that have a name of their own: the date that ends something set for the first time, or a choice that
 * became a given one. The first that fits is the one said, and the date that tells it is not repeated as a value.
 */
const meanings: Partial<Record<ChangedKind, Meaning[]>> = {
  BuildingInfo: [{ field: 'RemovedAt', say: () => t('Removed the information') }],
  CommonArea: [{ field: 'RemovedAt', say: () => t('Removed the area') }],
  Document: [{ field: 'RemovedAt', say: () => t('Removed the document') }],
  DrawDate: [{ field: 'DrawnAt', say: () => t('Drew the booking of') }],
  LedgerEntry: [{ field: 'VoidedAt', say: () => t('Cancelled the entry') }],
  Membership: [{ field: 'Role', say: () => t('Changed the role of') }],
  Notice: [{ field: 'WithdrawnAt', say: () => t('Withdrew the notice') }],
  Obligation: [{ field: 'ClosedAt', say: () => t('Closed the deadline') }],
  Poll: [{ field: 'ClosedAt', say: () => t('Closed the poll') }],
  Reservation: [
    { field: 'Status', to: 'Confirmed', say: () => t('Approved the booking') },
    { field: 'Status', to: 'Refused', say: () => t('Refused the booking') },
    { field: 'Status', to: 'Cancelled', say: () => t('Cancelled the booking') },
  ],
  ServiceContract: [{ field: 'RemovedAt', say: () => t('Removed the contract') }],
  Survey: [{ field: 'ClosedAt', say: () => t('Closed the survey') }],
  Ticket: [
    { field: 'Status', to: 'Resolved', say: () => t('Closed the request') },
    { field: 'FirstResponseAt', say: () => t('Answered the request') },
  ],
  Visit: [{ field: 'VoidedAt', say: () => t('Voided the visit') }],
}

/** The dates that end something: once the verb says it, the date is not shown as a value. */
const endings = new Set(['WithdrawnAt', 'RemovedAt', 'VoidedAt', 'ClosedAt', 'DrawnAt'])

const fits = (meaning: Meaning, fields: readonly FieldChange[]): FieldChange | undefined =>
  fields.find((f) => f.field === meaning.field && (meaning.to === undefined ? (endings.has(f.field) || f.field === 'FirstResponseAt' ? f.before === null && f.after !== null : true) : f.after === meaning.to))

const fieldText: Record<string, () => string> = {
  Account: () => t('Account'),
  AlertedAt: () => t('Team alerted'),
  AmountCents: () => t('Amount'),
  Answer: () => t('Answer'),
  Bill: () => t('Bill'),
  Block: () => t('Block'),
  Body: () => t('Text'),
  Booking: () => t('Way of booking'),
  BookingLink: () => t('Booking link'),
  BookingMaxPerMonth: () => t('Bookings a month'),
  BookingNeedsApproval: () => t('Booking needs approval'),
  BookingNotes: () => t('Notes of the booking'),
  BookingPeriod: () => t('Period of the booking'),
  CancelReason: () => t('Reason'),
  Capacity: () => t('Capacity'),
  Category: () => t('Category'),
  Cause: () => t('Cause'),
  ChosenQuoteId: () => t('Chosen quote'),
  ClosedAt: () => t('Closed on'),
  CompetenceMonth: () => t('Month of reference'),
  Date: () => t('Date'),
  DecidedAt: () => t('Decided on'),
  Description: () => t('Description'),
  DocumentId: () => t('Document'),
  DoneOn: () => t('Done on'),
  DueDate: () => t('Due date'),
  Email: () => t('E-mail'),
  Explanation: () => t('Explanation'),
  FileId: () => t('File'),
  FileName: () => t('File'),
  FirstResponseAt: () => t('First answer'),
  HasElevator: () => t('Elevator'),
  HasGenerator: () => t('Generator'),
  HasOwnStaff: () => t('Own staff'),
  HasPipedGas: () => t('Piped gas'),
  HasPool: () => t('Pool'),
  Hours: () => t('Hours'),
  JobFunction: () => t('Job function'),
  Justification: () => t('Justification'),
  Kept: () => t('Kept'),
  Kind: () => t('Relation'),
  LastActivityAt: () => t('Last activity'),
  FirstDay: () => t('First day'),
  LastDay: () => t('Last day'),
  LastDoneOn: () => t('Last time done'),
  LeadDays: () => t('Days of notice'),
  LogoFileName: () => t('Logo'),
  LogoId: () => t('Logo'),
  Month: () => t('Month'),
  Name: () => t('Name'),
  Note: () => t('Note'),
  Notes: () => t('Notes'),
  Number: () => t('Number'),
  ObligationsEnabled: () => t('Deadlines in the contract'),
  OnboardedAt: () => t('First steps done on'),
  Part: () => t('Part of the building'),
  Phone: () => t('Phone'),
  Question: () => t('Question'),
  QuotesEnabled: () => t('Quotes in the contract'),
  Reading: () => t('Reading of the text'),
  Reason: () => t('Reason'),
  ReceiptFileId: () => t('Receipt'),
  ReceiptsEnabled: () => t('Receipts in the contract'),
  RecurrenceMonths: () => t('Repeats'),
  RemovedAt: () => t('Removed on'),
  RequiredQuotes: () => t('Quotes asked for'),
  ResolvedAt: () => t('Resolved on'),
  ResponseDueAt: () => t('Deadline of the answer'),
  ResponseEnabled: () => t('Answer in time in the contract'),
  ResponseHours: () => t('Hours to answer'),
  Role: () => t('Role'),
  Rules: () => t('Rules'),
  ShiftList: () => t('Shifts'),
  ShowContact: () => t('Show contact'),
  Status: () => t('Status'),
  Subject: () => t('Subject'),
  Supplier: () => t('Supplier'),
  Text: () => t('Text'),
  Title: () => t('Title'),
  Unit: () => t('Unit'),
  UnitId: () => t('Unit'),
  Urgent: () => t('Urgent'),
  UseInAnswers: () => t('Used in the answers'),
  Verdict: () => t('Verdict'),
  VisitsCount: () => t('Number of visits'),
  VisitsEnabled: () => t('Visits in the contract'),
  VisitsPeriod: () => t('Period of the visits'),
  VoidedAt: () => t('Voided on'),
  VoidReason: () => t('Reason'),
}

/** The choices kept by name, by what they belong to when the same field means another thing elsewhere. */
const choiceText: Record<string, (value: string) => string | undefined> = {
  'Document.Category': (value) => documentCategoryLabel(value as DocumentCategory),
  'LedgerEntry.Category': (value) => entryCategoryLabel(value as EntryCategory),
  'Obligation.Category': (value) => obligationCategoryLabel(value as ObligationCategory),
  'Ticket.Category': (value) => categoryLabel(value as TicketCategory),
  'Ticket.Status': (value) => ticketStatusLabel(value as TicketStatus),
  'Procurement.Status': (value) => ({ Collecting: t('Collecting quotes'), Decided: t('Decided') })[value],
  'Reservation.Status': (value) => ({ Pending: t('Waiting for an answer'), Confirmed: t('Confirmed'), Refused: t('Refused'), Cancelled: t('Cancelled') })[value],
  'Reservation.Cause': (value) => ({ None: t('None'), OtherConfirmed: t('Another booking was confirmed'), NotDrawn: t('Not drawn'), AreaRemoved: t('Area removed'), AreaClosed: t('Area closed for a while'), PersonLeft: t('Who booked left the building') })[value],
  'CommonArea.Booking': (value) => ({ None: t('No booking'), Team: t('With the team'), Elsewhere: t('In another place') })[value],
  'CommonArea.BookingPeriod': (value) => ({ Day: t('Whole day'), Shift: t('By shift') })[value],
  'Document.Reading': (value) => ({ NotRead: t('Not read'), Waiting: t('Waiting to be read'), Ready: t('Read'), Failed: t('Failed to read'), NoText: t('With no text') })[value],
  'Employee.JobFunction': (value) => {
    const job = employeeFunctions.find((job) => job === value)
    return job ? employeeFunctionLabel(job) : undefined
  },
  'FindingReview.Verdict': (value) => ({ Cleared: t('It is right'), Problem: t('It is a problem') })[value],
  'Membership.Role': roleLabel,
  'Occupancy.Kind': (value) => kindLabel(value as ResidentKind),
  'ServiceContract.VisitsPeriod': (value) => ({ Week: t('Week'), Month: t('Month') })[value],
}

const isDay = /^\d{4}-\d{2}-\d{2}$/
const isInstant = /^\d{4}-\d{2}-\d{2}T/
const isId = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

/** The letters of a value shown; the text of a notice would push the rest of the list away. */
const longest = 80

const moment = (instant: string) => t('{{date}} at {{time}}', { date: fullDate(todayISO(new Date(instant))), time: timeOfDay(instant) })

/** One value in words; the attached file or the chosen item is only said to be there. */
export function valueLabel(entity: string, field: string, value: string | number | boolean | null): string {
  if (typeof value === 'boolean') return value ? t('yes') : t('no')
  if (field === 'Account') return accountLabel(String(value ?? ''))
  if (value === null || value === '') return t('empty')
  if (typeof value === 'number') {
    if (field.endsWith('Cents')) return formatCents(value)
    return field === 'RecurrenceMonths' ? recurrenceLabel(value) : String(value)
  }
  const choice = choiceText[`${entity}.${field}`]
  if (choice) return choice(value) ?? value
  if (isDay.test(value)) return fullDate(value)
  if (isInstant.test(value)) return moment(value)
  if (isId.test(value)) return t('filled in')
  return value.length > longest ? `${value.slice(0, longest).trimEnd()}…` : value
}

/** One side of a change in words, or null when there was nothing there. */
const side = (entity: string, field: string, raw: FieldChange['before']): string | null =>
  raw === null || raw === '' ? (field === 'Account' && raw === '' ? valueLabel(entity, field, raw) : null) : valueLabel(entity, field, raw)

/** What was done to several things at once, when the kind of thing is one the site does not know. */
const severalText: Record<RecordedChange['action'], () => string> = {
  Added: () => t('Added'),
  Modified: () => t('Changed'),
  Deleted: () => t('Took out'),
}

/**
 * The words of one line of the changes: who did it, what was done to what, on which screen, and each value before and
 * after. A line about several things says how many they are; one about a thing that was removed opens nothing.
 */
export function describeChange(change: RecordedChange): ChangeLine {
  const kind = (words as Record<string, Words | undefined>)[change.entity]
  const screen = screenOf(change.entity)
  const several = change.count > 1
  const edited = change.action === 'Modified'
  const meaning = edited && !several ? meanings[change.entity]?.find((m) => fits(m, change.fields)) : undefined
  const told = meaning && endings.has(meaning.field) ? fits(meaning, change.fields) : undefined
  const verb = change.action === 'Added' ? kind?.added() : change.action === 'Deleted' ? kind?.removed() : kind?.changed()
  const name = [change.subject, change.personName].filter(Boolean).join(' · ')
  const open = screen && shown(screen) && !change.removed && change.action !== 'Deleted'
    ? (!several && change.entityId ? screen.item?.[change.entity]?.(change.entityId) : undefined) ?? screen.path
    : undefined

  return {
    id: change.id,
    at: change.at,
    ...actorOf(change),
    phrase: several ? severalText[change.action]() : meaning?.say() ?? verb ?? `${severalText[change.action]()} ${plain(change.entity)}`,
    item: several ? (kind?.many(change.count) ?? t('{{count}} items', { count: change.count })) : name,
    under: screen?.label() ?? '',
    to: open,
    opens: screen?.label() ?? '',
    values: change.fields.filter((f) => f !== told).map(({ field, before, after }) => ({
      label: fieldText[field]?.() ?? plain(field),
      before: side(change.entity, field, before),
      after: side(change.entity, field, after),
    })).filter((value) => value.before !== null || value.after !== null),
  }
}
