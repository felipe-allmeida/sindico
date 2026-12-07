import type { ResidentKind, ResponseState, Role, Ticket, TicketCategory, TicketStatus, Unit, EntryCategory, ExpenseCategory, IncomeCategory, Procurement } from '../api/types'
import { t } from '../i18n'
import { whenLabel } from './dates'

const roleText: Record<Role, () => string> = {
  Resident: () => t('Resident'),
  Counselor: () => t('Board member'),
  Staff: () => t('Management team'),
  Manager: () => t('Building manager'),
}

const kindText: Record<ResidentKind, () => string> = {
  Owner: () => t('Owner'),
  Tenant: () => t('Tenant'),
  Dweller: () => t('Lives in the unit'),
}

/** The name of a role in the condo, or the role itself when it is unknown. */
export const roleLabel = (role: string): string => (roleText as Record<string, (() => string) | undefined>)[role]?.() ?? role

export const kindLabel = (kind: ResidentKind): string => kindText[kind]()

export const roles = Object.keys(roleText) as Role[]
export const kinds = Object.keys(kindText) as ResidentKind[]

/** The roles a person can give, mirroring the server rule: only the manager gives the team and manager roles. */
export function grantableRoles(actor: string): Role[] {
  if (actor === 'Manager') return roles
  if (actor === 'Staff') return ['Resident', 'Counselor']
  return []
}

/** How a unit is called in a sentence: "A 301" with a block, "301" without. */
export const unitLabel = (unit: Pick<Unit, 'block' | 'number'>): string =>
  unit.block ? `${unit.block} ${unit.number}` : unit.number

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
