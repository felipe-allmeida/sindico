import type { ComponentType, SVGProps } from 'react'
import type { TFunction } from 'i18next'
import { Permission } from '../api/types'
import {
  BellIcon, BuildingIcon, CalendarIcon, ChatBubbleIcon, CheckIcon, ChecklistIcon, FolderIcon, HomeIcon, InfoIcon, MailOpenIcon,
  PeopleIcon, PinIcon, QuotesIcon, StarIcon, WalletIcon,
} from '../components/icons'
import { AreaPage, AreasPage } from '../pages/building/AreasPage'
import { DocumentsPage } from '../pages/building/DocumentsPage'
import { InfoPage } from '../pages/building/InfoPage'
import { NoticesPage } from '../pages/building/NoticesPage'
import { ObligationsPage } from '../pages/building/ObligationsPage'
import { ReservationsPage } from '../pages/building/ReservationsPage'
import { ConversationPage, ConversationsPage } from '../pages/conversations/ConversationsPage'
import { AccountsPage } from '../pages/finance/AccountsPage'
import { FinancePanelPage } from '../pages/finance/FinancePanelPage'
import { ImportStatementPage } from '../pages/finance/ImportStatementPage'
import { MonthSummaryPage } from '../pages/finance/MonthSummaryPage'
import { HomePage } from '../pages/home/HomePage'
import { PeoplePage } from '../pages/people/PeoplePage'
import { ProcurementPage } from '../pages/procurements/ProcurementPage'
import { ProcurementsPage } from '../pages/procurements/ProcurementsPage'
import { CommitmentsPage } from '../pages/service/CommitmentsPage'
import { ReportPage } from '../pages/service/ReportPage'
import { SurveyPage } from '../pages/service/SurveyPage'
import { VisitsPage } from '../pages/service/VisitsPage'
import { TicketPage } from '../pages/tickets/TicketPage'
import { TicketsPage } from '../pages/tickets/TicketsPage'
import { ImportPage } from '../pages/units/ImportPage'
import { UnitsPage } from '../pages/units/UnitsPage'
import { features, type Feature } from './features'

/** One permission of the API, such as tickets:open. */
type PermissionName = (typeof Permission)[keyof typeof Permission]

/** An entry of the menu: its name, its icon and who sees it. */
export type MenuEntry = {
  /** The name in the menu, which may depend on what the person can do. */
  label: (t: TFunction, can: (permission: PermissionName) => boolean) => string
  icon: ComponentType<SVGProps<SVGSVGElement>>
  /** The permission that shows the entry; null shows it to everyone in the building. */
  permission: PermissionName | null
  /** Marks the entry only on its own address, not on the addresses under it. */
  end?: boolean
}

/** A screen of the building's panel. */
export type AppRoute = {
  /** The address, from the root of the site. */
  path: string
  page: ComponentType
  /** The part of the pilot the screen belongs to; off, the screen and its menu entry are gone. */
  feature?: Feature
  /** Its entry in the menu, when it has one. Screens of one item are reached from their list. */
  menu?: MenuEntry
}

/**
 * Every screen inside the building's panel, in the order of the menu.
 * @remarks Showing an entry is not an authorization: the API checks the permission of every request.
 */
export const routes: readonly AppRoute[] = [
  { path: '/', page: HomePage, menu: { label: (t) => t('Home'), icon: HomeIcon, permission: null, end: true } },
  {
    path: '/tickets', page: TicketsPage,
    menu: { label: (t, can) => (can(Permission.TicketsHandle) ? t('Requests') : t('My requests')), icon: MailOpenIcon, permission: Permission.TicketsOpen },
  },
  { path: '/tickets/:id', page: TicketPage },
  { path: '/conversations', page: ConversationsPage, menu: { label: (t) => t('Conversations'), icon: ChatBubbleIcon, permission: Permission.TicketsHandle } },
  { path: '/conversations/:userId', page: ConversationPage },
  { path: '/commitments', page: CommitmentsPage, menu: { label: (t) => t('Commitments'), icon: CheckIcon, permission: Permission.ServiceRead } },
  { path: '/report', page: ReportPage },
  { path: '/notices', page: NoticesPage, menu: { label: (t) => t('Notices'), icon: BellIcon, permission: Permission.BuildingRead } },
  { path: '/accounts', page: AccountsPage, feature: 'accounts', menu: { label: (t) => t('Accounts'), icon: WalletIcon, permission: Permission.FinanceRead } },
  { path: '/accounts/panel', page: FinancePanelPage, feature: 'accounts' },
  { path: '/accounts/summary', page: MonthSummaryPage, feature: 'accounts' },
  { path: '/accounts/import', page: ImportStatementPage, feature: 'accounts' },
  { path: '/procurements', page: ProcurementsPage, feature: 'procurements', menu: { label: (t) => t('Hirings'), icon: QuotesIcon, permission: Permission.FinanceRead } },
  { path: '/procurements/:id', page: ProcurementPage, feature: 'procurements' },
  { path: '/obligations', page: ObligationsPage, menu: { label: (t) => t('Obligations'), icon: ChecklistIcon, permission: Permission.BuildingRead } },
  { path: '/visits', page: VisitsPage, feature: 'visits', menu: { label: (t) => t('Visits'), icon: PinIcon, permission: Permission.ServiceRead } },
  { path: '/survey', page: SurveyPage, feature: 'survey', menu: { label: (t) => t('Survey'), icon: StarIcon, permission: Permission.ServiceRead } },
  { path: '/documents', page: DocumentsPage, feature: 'documents', menu: { label: (t) => t('Documents'), icon: FolderIcon, permission: Permission.BuildingRead } },
  { path: '/info', page: InfoPage, menu: { label: (t) => t('Information'), icon: InfoIcon, permission: Permission.BuildingRead } },
  { path: '/areas', page: AreasPage, menu: { label: (t) => t('Common areas'), icon: StarIcon, permission: Permission.BuildingRead } },
  { path: '/areas/:id', page: AreaPage },
  { path: '/reservations', page: ReservationsPage, menu: { label: (t) => t('Bookings'), icon: CalendarIcon, permission: Permission.BuildingRead } },
  { path: '/units', page: UnitsPage, menu: { label: (t) => t('Units'), icon: BuildingIcon, permission: Permission.UnitsRead } },
  { path: '/units/import', page: ImportPage },
  { path: '/people', page: PeoplePage, menu: { label: (t) => t('People'), icon: PeopleIcon, permission: Permission.MembersRead } },
]

/** Whether the part of the pilot a screen belongs to is on. Read at each render, since the switches can change. */
export function isOn(route: AppRoute): boolean {
  return route.feature === undefined || features[route.feature]
}
