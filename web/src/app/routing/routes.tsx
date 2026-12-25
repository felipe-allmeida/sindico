import type { ComponentType } from 'react'
import type { TFunction } from 'i18next'
import { Permission } from '../../api/types'
import type { IconName } from '../../components/design-system/icon/Icon'
import { features, type Feature } from '../features'
import { screen } from './screen'

/** The screens, each fetched when first shown. */
const AreaPage = screen(() => import('../../pages/area/AreaPage'), 'AreaPage')
const AreasPage = screen(() => import('../../pages/areas/AreasPage'), 'AreasPage')
const DocumentsPage = screen(() => import('../../pages/documents/DocumentsPage'), 'DocumentsPage')
const InfoPage = screen(() => import('../../pages/info/InfoPage'), 'InfoPage')
const NoticesPage = screen(() => import('../../pages/notices/NoticesPage'), 'NoticesPage')
const PollsPage = screen(() => import('../../pages/polls/PollsPage'), 'PollsPage')
const ObligationsPage = screen(() => import('../../pages/obligations/ObligationsPage'), 'ObligationsPage')
const ObligationCatalogPage = screen(() => import('../../pages/obligation-catalog/ObligationCatalogPage'), 'ObligationCatalogPage')
const ReservationsPage = screen(() => import('../../pages/reservations/ReservationsPage'), 'ReservationsPage')
const ConversationPage = screen(() => import('../../pages/conversation/ConversationPage'), 'ConversationPage')
const ConversationsPage = screen(() => import('../../pages/conversations/ConversationsPage'), 'ConversationsPage')
const AccountsPage = screen(() => import('../../pages/accounts/AccountsPage'), 'AccountsPage')
const FinancePanelPage = screen(() => import('../../pages/finance-panel/FinancePanelPage'), 'FinancePanelPage')
const ImportStatementPage = screen(() => import('../../pages/import-statement/ImportStatementPage'), 'ImportStatementPage')
const MonthSummaryPage = screen(() => import('../../pages/month-summary/MonthSummaryPage'), 'MonthSummaryPage')
const HomePage = screen(() => import('../../pages/home/HomePage'), 'HomePage')
const EmployeesPage = screen(() => import('../../pages/employees/EmployeesPage'), 'EmployeesPage')
const PeoplePage = screen(() => import('../../pages/people/PeoplePage'), 'PeoplePage')
const ProcurementPage = screen(() => import('../../pages/procurement/ProcurementPage'), 'ProcurementPage')
const ProcurementsPage = screen(() => import('../../pages/procurements/ProcurementsPage'), 'ProcurementsPage')
const DeadlinePage = screen(() => import('../../pages/deadline/DeadlinePage'), 'DeadlinePage')
const DeadlineDatesPage = screen(() => import('../../pages/deadline-dates/DeadlineDatesPage'), 'DeadlineDatesPage')
const NewDeadlinePage = screen(() => import('../../pages/new-deadline/NewDeadlinePage'), 'NewDeadlinePage')
const CommitmentsPage = screen(() => import('../../pages/commitments/CommitmentsPage'), 'CommitmentsPage')
const ReportPage = screen(() => import('../../pages/report/ReportPage'), 'ReportPage')
const SurveyPage = screen(() => import('../../pages/survey/SurveyPage'), 'SurveyPage')
const VisitsPage = screen(() => import('../../pages/visits/VisitsPage'), 'VisitsPage')
const TicketPage = screen(() => import('../../pages/ticket/TicketPage'), 'TicketPage')
const TicketsPage = screen(() => import('../../pages/tickets/TicketsPage'), 'TicketsPage')
const ImportPage = screen(() => import('../../pages/import/ImportPage'), 'ImportPage')
const AuditPage = screen(() => import('../../pages/audit/AuditPage'), 'AuditPage')
const AccountPage = screen(() => import('../../pages/account/AccountPage'), 'AccountPage')
const UnitsPage = screen(() => import('../../pages/units/UnitsPage'), 'UnitsPage')
const UnitPage = screen(() => import('../../pages/unit/UnitPage'), 'UnitPage')
const NewUnitPage = screen(() => import('../../pages/new-unit/NewUnitPage'), 'NewUnitPage')
const NewUnitRangePage = screen(() => import('../../pages/new-units/NewUnitRangePage'), 'NewUnitRangePage')
const BuildingDataPage = screen(() => import('../../pages/building-data/BuildingDataPage'), 'BuildingDataPage')

/** One permission of the API, such as tickets:open. */
type PermissionName = (typeof Permission)[keyof typeof Permission]

/** The parts of the menu, in their order: serving people, running the building, the building itself and checking. */
export const menuGroups = ['service', 'management', 'building', 'control'] as const

/** A part of the menu, such as management. */
export type MenuGroup = (typeof menuGroups)[number]

/** The name of each part of the menu. */
export const menuGroupLabel = (t: TFunction, group: MenuGroup): string =>
  ({ service: t('Service'), management: t('Management'), building: t('Building'), control: t('Control') })[group]

/** An entry of the menu: its name, its icon and who sees it. */
export type MenuEntry = {
  /** The part of the menu it sits in; the home screen sits above all of them. */
  group?: MenuGroup
  /** The name in the menu, which may depend on what the person can do. */
  label: (t: TFunction, can: (permission: PermissionName) => boolean) => string
  icon: IconName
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
  { path: '/', page: HomePage, menu: { label: (t) => t('Home'), icon: 'Home', permission: null, end: true } },
  {
    path: '/tickets', page: TicketsPage,
    menu: { group: 'service', label: (t, can) => (can(Permission.TicketsHandle) ? t('Requests') : t('My requests')), icon: 'MailOpen', permission: Permission.TicketsOpen },
  },
  { path: '/tickets/:id', page: TicketPage },
  { path: '/conversations', page: ConversationsPage, menu: { group: 'service', label: (t) => t('Conversations'), icon: 'ChatBubble', permission: Permission.ConversationsRead } },
  { path: '/conversations/:userId', page: ConversationPage },
  { path: '/commitments', page: CommitmentsPage, menu: { group: 'management', label: (t) => t('Commitments'), icon: 'Checklist', permission: Permission.ServiceRead } },
  { path: '/commitments/deadlines/new', page: NewDeadlinePage },
  { path: '/commitments/deadlines/dates', page: DeadlineDatesPage },
  { path: '/commitments/deadlines/:id', page: DeadlinePage },
  { path: '/report', page: ReportPage },
  { path: '/notices', page: NoticesPage, menu: { group: 'service', label: (t) => t('Notices'), icon: 'Bell', permission: Permission.BuildingRead } },
  { path: '/polls', page: PollsPage, menu: { group: 'service', label: (t) => t('Polls'), icon: 'Poll', permission: Permission.BuildingRead } },
  { path: '/accounts', page: AccountsPage, feature: 'accounts', menu: { group: 'management', label: (t) => t('Accounts'), icon: 'Wallet', permission: Permission.FinanceRead } },
  { path: '/accounts/panel', page: FinancePanelPage, feature: 'accounts' },
  { path: '/accounts/summary', page: MonthSummaryPage, feature: 'accounts' },
  { path: '/accounts/import', page: ImportStatementPage, feature: 'accounts' },
  { path: '/procurements', page: ProcurementsPage, feature: 'procurements', menu: { group: 'management', label: (t) => t('Hirings'), icon: 'Quotes', permission: Permission.FinanceRead } },
  { path: '/procurements/:id', page: ProcurementPage, feature: 'procurements' },
  // The deadlines of the building are a tab of Commitments; the address stays for links already sent.
  { path: '/obligations', page: ObligationsPage },
  { path: '/obligations/catalog', page: ObligationCatalogPage },
  { path: '/visits', page: VisitsPage, feature: 'visits', menu: { group: 'management', label: (t) => t('Visits'), icon: 'Pin', permission: Permission.ServiceRead } },
  { path: '/survey', page: SurveyPage, feature: 'survey', menu: { group: 'management', label: (t) => t('Survey'), icon: 'Star', permission: Permission.ServiceRead } },
  { path: '/documents', page: DocumentsPage, feature: 'documents', menu: { group: 'management', label: (t) => t('Documents'), icon: 'Folder', permission: Permission.BuildingRead } },
  { path: '/employees', page: EmployeesPage, menu: { group: 'management', label: (t) => t('Employees'), icon: 'Badge', permission: Permission.BuildingRead } },
  { path: '/info', page: InfoPage, menu: { group: 'building', label: (t) => t('Information'), icon: 'Info', permission: Permission.BuildingRead } },
  { path: '/areas', page: AreasPage, menu: { group: 'building', label: (t) => t('Common areas'), icon: 'Kiosk', permission: Permission.BuildingRead } },
  { path: '/areas/:id', page: AreaPage },
  { path: '/reservations', page: ReservationsPage, menu: { group: 'building', label: (t) => t('Bookings'), icon: 'Calendar', permission: Permission.BuildingRead } },
  { path: '/units', page: UnitsPage, menu: { group: 'building', label: (t) => t('Units'), icon: 'Building', permission: Permission.UnitsRead } },
  { path: '/units/import', page: ImportPage },
  { path: '/units/new', page: NewUnitPage },
  { path: '/units/new/range', page: NewUnitRangePage },
  { path: '/units/:unitId', page: UnitPage },
  { path: '/building', page: BuildingDataPage },
  { path: '/account', page: AccountPage },
  { path: '/people', page: PeoplePage, menu: { group: 'building', label: (t) => t('People'), icon: 'People', permission: Permission.MembersRead } },
  { path: '/audit', page: AuditPage, menu: { group: 'control', label: (t) => t('Audit'), icon: 'Shield', permission: Permission.AuditRead } },
]

/** Whether the part of the pilot a screen belongs to is on. Read at each render, since the switches can change. */
export function isOn(route: AppRoute): boolean {
  return route.feature === undefined || features[route.feature]
}
