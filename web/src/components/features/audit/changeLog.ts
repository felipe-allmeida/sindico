import { t } from '../../../i18n'
import { employeeFunctions } from '../../../api/types'
import type { ChangedKind, DocumentCategory, EntryCategory, ObligationCategory, RecordedChange, ResidentKind, TicketCategory, TicketStatus } from '../../../api/types'
import { fullDate, timeOfDay, todayISO } from '../../../lib/dates'
import { accountLabel, categoryLabel, documentCategoryLabel, employeeFunctionLabel, entryCategoryLabel, kindLabel, obligationCategoryLabel, recurrenceLabel, roleLabel, ticketStatusLabel } from '../../../lib/labels'
import { formatCents } from '../../../lib/money'
import { plain, sourceLabel } from './accessLog'

/** A change in words: when, who, from where, what was done to what, and each value before and after. */
export interface ChangeRow {
  id: string
  when: string
  who: string
  source: string
  action: string
  what: string
  details: string[]
}

const kindText: Record<ChangedKind, () => string> = {
  AreaClosure: () => t('Closure of an area'),
  BuildingInfo: () => t('Building information'),
  BuildingProfile: () => t('What the building has'),
  CommitmentMark: () => t('Mark of a commitment'),
  CommonArea: () => t('Common area'),
  Condo: () => t('Condo'),
  CustomCommitment: () => t('Commitment'),
  Document: () => t('Document'),
  DrawDate: () => t('Draw'),
  Employee: () => t('Employee'),
  FindingReview: () => t('Review of a finding'),
  LedgerEntry: () => t('Entry of the accounts'),
  Membership: () => t('Person of the building'),
  Notice: () => t('Notice'),
  Obligation: () => t('Deadline'),
  ObligationCompletion: () => t('Deadline met'),
  Occupancy: () => t('Person of a unit'),
  Poll: () => t('Poll'),
  Procurement: () => t('Hiring'),
  Quote: () => t('Quote'),
  Reservation: () => t('Reservation'),
  ServiceBrand: () => t('Brand of the report'),
  ServiceContract: () => t('Contract'),
  StatementImport: () => t('Imported statement'),
  StoredFile: () => t('File'),
  Survey: () => t('Survey'),
  Ticket: () => t('Request'),
  Unit: () => t('Unit'),
  User: () => t('Registration of a person'),
  Visit: () => t('Visit'),
  VisitPhoto: () => t('Photo of a visit'),
}

export const changedKindLabel = (kind: string): string => (kindText as Record<string, (() => string) | undefined>)[kind]?.() ?? plain(kind)

/** The kinds of thing whose changes are recorded, in the order of their names. */
export const changedKinds = (): { value: string; label: string }[] =>
  Object.keys(kindText).map((value) => ({ value, label: changedKindLabel(value) })).sort((a, b) => a.label.localeCompare(b.label))

/** The dates that end something: setting one is said by the verb and not as a value that changed. */
const endings: Record<string, () => string> = {
  WithdrawnAt: () => t('Withdrew'),
  RemovedAt: () => t('Removed it'),
  VoidedAt: () => t('Voided'),
  ClosedAt: () => t('Closed it'),
  DrawnAt: () => t('Drew'),
}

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

const actionText: Record<RecordedChange['action'], () => string> = {
  Added: () => t('Created it'),
  Modified: () => t('Changed it'),
  Deleted: () => t('Removed it'),
}

/** The words of one change. An edit says each value before and after; what was created or removed, only the value. */
export function describeChange(change: RecordedChange): ChangeRow {
  const ending = change.action === 'Modified' ? change.fields.find((f) => f.field in endings && f.before === null && f.after !== null) : undefined
  const name = [change.subject, change.personName].filter(Boolean).join(' · ')
  const value = (field: string, raw: string | number | boolean | null) => valueLabel(change.entity, field, raw)

  return {
    id: change.id,
    when: moment(change.at),
    who: change.actorUserId === null ? t('System') : (change.actorName ?? t('Someone outside the building')),
    source: sourceLabel(change.source),
    action: ending ? endings[ending.field]!() : actionText[change.action](),
    what: name ? `${changedKindLabel(change.entity)} · ${name}` : changedKindLabel(change.entity),
    details: change.fields.filter((f) => f !== ending).map(({ field, before, after }) => {
      const label = fieldText[field]?.() ?? plain(field)
      return change.action === 'Modified'
        ? t('{{field}}: from {{before}} to {{after}}', { field: label, before: value(field, before), after: value(field, after) })
        : `${label}: ${value(field, change.action === 'Added' ? after : before)}`
    }),
  }
}
