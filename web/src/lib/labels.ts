import type { SlotState } from './deadlines'
import type { EmployeeFunction, ResidentKind, ResponseState, Role, Ticket, TicketCategory, TicketStatus, Unit, EntryCategory, ExpenseCategory, IncomeCategory, Procurement, DocumentCategory, Obligation, ObligationCategory, CatalogSource, SurveyResult, VisitWeek, WeekState } from '../api/types'
import { t } from '../i18n'
import i18n from '../i18n'
import { fullDate, relativeDay, shortDate, whenLabel } from './dates'

const roleText: Record<Role, () => string> = {
  Resident: () => t('Resident'),
  Counselor: () => t('Board member'),
  DeputyManager: () => t('Deputy manager'),
  Staff: () => t('Management team'),
  Manager: () => t('Building manager'),
}

const kindText: Record<ResidentKind, () => string> = {
  Owner: () => t('Owner'),
  Tenant: () => t('Tenant'),
  Dweller: () => t('Lives in the unit'),
  Operator: () => t('Short-stay operator'),
}

/** The name of a role in the condo, or the role itself when it is unknown. */
export const roleLabel = (role: string): string => (roleText as Record<string, (() => string) | undefined>)[role]?.() ?? role

export const kindLabel = (kind: ResidentKind): string => kindText[kind]()

export const roles = Object.keys(roleText) as Role[]
export const kinds = Object.keys(kindText) as ResidentKind[]

/** The roles a person can give, mirroring the server rule: only the manager gives the team and manager roles. */
export function grantableRoles(actor: string): Role[] {
  if (actor === 'Manager') return roles
  if (actor === 'Staff' || actor === 'DeputyManager') return ['Resident', 'Counselor']
  return []
}

export const grantableResidentRoles = (actor: string): Role[] => grantableRoles(actor).filter((role) => role !== 'Staff')

const employeeFunctionText: Record<EmployeeFunction, () => string> = {
  Caretaker: () => t('Caretaker'),
  Cleaning: () => t('Cleaning'),
  Doorman: () => t('Doorman'),
}

export const employeeFunctionLabel = (job: EmployeeFunction): string => employeeFunctionText[job]()

/** A part of the building as people write it: "RESIDENCIAL" becomes "Residencial". */
export const partLabel = (part: string): string =>
  part.toLocaleLowerCase('pt-BR').replace(/(^|\s)\p{L}/gu, (first) => first.toLocaleUpperCase('pt-BR'))

/** The name of an account: the part of the building, or the general account shared by all. */
export const accountLabel = (account: string): string => (account ? partLabel(account) : t('General'))

/** How a unit is called in a sentence: "Residencial A 301" with part and block, "301" with neither. */
export const unitLabel = (unit: Pick<Unit, 'block' | 'number'> & { part?: string }): string =>
  [unit.part ? partLabel(unit.part) : '', unit.block, unit.number].filter(Boolean).join(' ')

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  const first = parts[0]!.charAt(0)
  const last = parts.length > 1 ? parts[parts.length - 1]!.charAt(0) : ''
  return (first + last).toUpperCase()
}

const titles = new Set(['dr', 'dra', 'sr', 'sra', 'prof', 'profa'])

/** The name to greet a person by: the first name, keeping a title such as "Dra." together with it. */
export function greetingName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return ''
  const withTitle = parts.length > 1 && titles.has(parts[0]!.replace(/\.$/, '').toLowerCase())
  return withTitle ? `${parts[0]} ${parts[1]}` : parts[0]!
}

const categoryText: Record<TicketCategory, () => string> = {
  Maintenance: () => t('Maintenance'),
  Billing: () => t('Fees and charges'),
  Neighbors: () => t('Noise and neighbors'),
  CommonAreas: () => t('Common areas'),
  Documents: () => t('Documents'),
  Other: () => t('Other'),
}

const ticketStatusText: Record<TicketStatus, () => string> = {
  Open: () => t('Waiting for the team'),
  Answered: () => t('Answered'),
  Resolved: () => t('Resolved'),
}

export const categoryLabel = (category: TicketCategory): string => categoryText[category]()
export const ticketStatusLabel = (status: TicketStatus): string => ticketStatusText[status]()
export const categories = Object.keys(categoryText) as TicketCategory[]
export const ticketStatuses = Object.keys(ticketStatusText) as TicketStatus[]

const incomeText: Record<IncomeCategory, () => string> = {
  Fees: () => t('Condo fees'),
  Fines: () => t('Fines and interest'),
  Rentals: () => t('Rental of common areas'),
  OtherIncome: () => t('Other income'),
}

const expenseText: Record<ExpenseCategory, () => string> = {
  Staff: () => t('Staff and payroll'),
  Utilities: () => t('Water, power and gas'),
  Maintenance: () => t('Maintenance'),
  Cleaning: () => t('Cleaning'),
  Security: () => t('Security and gatehouse'),
  Administration: () => t('Administration'),
  Insurance: () => t('Insurance'),
  Taxes: () => t('Taxes and fees'),
  Works: () => t('Works and improvements'),
  OtherExpense: () => t('Other expenses'),
}

export const incomeCategories = Object.keys(incomeText) as IncomeCategory[]
export const expenseCategories = Object.keys(expenseText) as ExpenseCategory[]
export const entryCategoryLabel = (category: EntryCategory): string => ({ ...incomeText, ...expenseText })[category]()
export const isExpense = (category: string): boolean => (expenseCategories as string[]).includes(category)

/** How many quotes a hiring has against the three it should have, in words. */
export function quotesLabel(procurement: Pick<Procurement, 'quotes' | 'requiredQuotes'>): string {
  return t('{{count}} of {{required}} quotes', { count: procurement.quotes.length, required: procurement.requiredQuotes })
}

/** Returns whether choosing a quote needs a written reason: fewer than three quotes, or not the cheapest. */
export function needsJustification(procurement: Pick<Procurement, 'quotes' | 'requiredQuotes'>, quoteId: string): boolean {
  const chosen = procurement.quotes.find((q) => q.id === quoteId)
  if (!chosen) return false
  return procurement.quotes.length < procurement.requiredQuotes || procurement.quotes.some((q) => q.amountCents < chosen.amountCents)
}

/** Where a request stands against the response deadline, in words. */
export function responseLabel(ticket: Pick<Ticket, 'responseState' | 'responseDueAt'>, now: Date = new Date()): string {
  switch (ticket.responseState) {
    case 'Running': return t('Answer due {{when}}', { when: whenLabel(ticket.responseDueAt, now) })
    case 'Overdue': return t('Late: was due {{when}}', { when: whenLabel(ticket.responseDueAt, now) })
    case 'OnTime': return t('Answered on time')
    case 'Late': return t('Answered late')
  }
}

/** How a response state is shown: kept, still counting, or missed. */
export function responseTone(state: ResponseState): 'good' | 'wait' | 'bad' {
  if (state === 'OnTime') return 'good'
  return state === 'Running' ? 'wait' : 'bad'
}

const obligationText: Record<ObligationCategory, () => string> = {
  License: () => t('Permits and licenses'),
  Inspection: () => t('Reports and inspections'),
  Insurance: () => t('Insurance'),
  Maintenance: () => t('Maintenance'),
  Assembly: () => t('Assemblies'),
  Other: () => t('Others'),
}

const documentText: Record<DocumentCategory, () => string> = {
  Minutes: () => t('Minutes'),
  Rules: () => t('Convention and house rules'),
  Reports: () => t('Permits and reports'),
  Insurance: () => t('Insurance'),
  Contracts: () => t('Contracts'),
  Accounts: () => t('Statements of accounts'),
  Other: () => t('Others'),
}

export const obligationCategories = Object.keys(obligationText) as ObligationCategory[]
export const documentCategories = Object.keys(documentText) as DocumentCategory[]
export const obligationCategoryLabel = (category: ObligationCategory): string => obligationText[category]()
export const documentCategoryLabel = (category: DocumentCategory): string => documentText[category]()

/** The repetitions the API accepts, in months; zero is an obligation that happens once. */
export const recurrences = [0, 1, 2, 3, 6, 12, 24, 36, 60]

/** How often an obligation repeats, in words. */
export function recurrenceLabel(months: number): string {
  if (months === 0) return t('Once')
  if (months === 1) return t('Every month')
  if (months % 12 === 0) return months === 12 ? t('Every year') : t('Every {{count}} years', { count: months / 12 })
  return t('Every {{count}} months', { count: months })
}

/** Where an obligation stands against its due date, in words. */
export function obligationLabel(obligation: Pick<Obligation, 'state' | 'dueDate' | 'cancelReason'>, today?: string): string {
  switch (obligation.state) {
    case 'Overdue': return t('Overdue since {{date}}', { date: shortDate(obligation.dueDate ?? '') })
    case 'DueSoon': return t('Due {{when}}', { when: relativeDay(obligation.dueDate ?? '', today) })
    case 'Ok': return t('Due on {{date}}', { date: fullDate(obligation.dueDate ?? '') })
    case 'Pending': return t('To be dated')
    case 'Closed': return obligation.cancelReason ? t('Cancelled') : t('Done')
  }
}

/** How an obligation state is shown: kept, coming up, missed, or no longer counting. */
/** Whether a deadline asks for its renewal now: it is past due or within its days of notice. One further away waits for its turn. */
export const needsRenewal = (obligation: Pick<Obligation, 'state'>): boolean => obligation.state === 'Overdue' || obligation.state === 'DueSoon'

export function obligationTone(state: Obligation['state']): 'good' | 'wait' | 'bad' | 'off' {
  if (state === 'Pending') return 'wait'
  if (state === 'Overdue') return 'bad'
  if (state === 'DueSoon') return 'wait'
  return state === 'Ok' ? 'good' : 'off'
}

const sourceText: Record<CatalogSource, () => string> = {
  Law: () => t('Law'),
  Standard: () => t('Standard'),
  Practice: () => t('Recommendation'),
}

/** Where the demand for an obligation of the catalog comes from, in one word. */
export const sourceLabel = (source: CatalogSource): string => sourceText[source]()

/** What asks for a deadline of the catalog: the law or standard by its name, or that it is a practice of the market; null outside the catalog. */
export function demandLabel(obligation: Pick<Obligation, 'source' | 'basis'>): string | null {
  if (!obligation.source) return null
  return obligation.source === 'Practice' ? t('Market practice') : obligation.basis || sourceLabel(obligation.source)
}

const slotText: Record<SlotState, () => string> = {
  done: () => t('Done, with the report'),
  noProof: () => t('Done, report missing'),
  overdue: () => t('Past due'),
  next: () => t('Next to do'),
  planned: () => t('Planned'),
}

/** The states of a date of a deadline, in the order the legend of the year shows them. */
export const slotStates = Object.keys(slotText) as SlotState[]
/** How one date of a deadline stands, in words. */
export const slotLabel = (state: SlotState): string => slotText[state]()

/** The name of a group of the year: how often its deadlines repeat. */
export function recurrenceGroupLabel(months: number): string {
  if (months === 0) return t('One-off')
  if (months === 1) return t('Monthly')
  if (months === 3) return t('Quarterly')
  if (months === 6) return t('Half-yearly')
  if (months === 12) return t('Yearly')
  return recurrenceLabel(months)
}

/** The size of a file in words, such as "340 kB" or "1,2 MB" in pt-BR. */
export function fileSize(bytes: number): string {
  const format = (value: number, digits: number) => new Intl.NumberFormat(i18n.language, { maximumFractionDigits: digits }).format(value)
  return bytes < 1_000_000 ? `${format(Math.max(1, Math.round(bytes / 1000)), 0)} kB` : `${format(bytes / 1_000_000, 1)} MB`
}

/** The days of a week, such as "07/12 a 13/12" in pt-BR. */
export const weekLabel = (week: Pick<VisitWeek, 'start' | 'end'>): string =>
  t('{{start}} to {{end}}', { start: shortDate(week.start), end: shortDate(week.end) })

const weekStateText: Record<WeekState, () => string> = {
  Kept: () => t('Visited'),
  Missed: () => t('No visit'),
  Running: () => t('This week, no visit yet'),
  Upcoming: () => t('Not started'),
  NotCounted: () => t('Before the first visit'),
}

export const weekStateLabel = (state: WeekState): string => weekStateText[state]()

/** How a week is shown: kept, still open, missed, or not judged. */
/** The colour of a kept share: green from 90%, yellow from 70%, red below; nothing when there is no number. */
export function percentTone(percent: number | null): 'good' | 'wait' | 'bad' | 'off' {
  if (percent === null) return 'off'
  return percent >= 90 ? 'good' : percent >= 70 ? 'wait' : 'bad'
}

export function weekTone(state: WeekState): 'good' | 'wait' | 'bad' | 'off' {
  if (state === 'Kept') return 'good'
  if (state === 'Missed') return 'bad'
  return state === 'Running' ? 'wait' : 'off'
}

/** The scores of a survey, from the lowest to the highest. */
export const scores = [1, 2, 3, 4, 5]

const scoreText: Record<number, () => string> = {
  1: () => t('Very dissatisfied'),
  2: () => t('Dissatisfied'),
  3: () => t('Neutral'),
  4: () => t('Satisfied'),
  5: () => t('Very satisfied'),
}

export const scoreLabel = (score: number): string => scoreText[score]?.() ?? String(score)

/** The average score of a survey with one decimal, such as "4,3" in pt-BR, or a dash without answers. */
export function averageLabel(result: Pick<SurveyResult, 'averageTenths'>): string {
  if (result.averageTenths === null) return '—'
  return new Intl.NumberFormat(i18n.language, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(result.averageTenths / 10)
}
