import { lazy, Suspense, useSyncExternalStore, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ApiError } from '../api/client'
import { AdminPage } from '../pages/AdminPage'
import { AccountsPage } from '../pages/AccountsPage'
import { FinancePanelPage } from '../pages/FinancePanelPage'
import { ImportStatementPage } from '../pages/ImportStatementPage'
import { MonthSummaryPage } from '../pages/MonthSummaryPage'
import { AreaPage, AreasPage } from '../pages/AreasPage'
import { InfoPage } from '../pages/InfoPage'
import { ReservationsPage } from '../pages/ReservationsPage'
import { ConversationPage, ConversationsPage } from '../pages/ConversationsPage'
import { CommitmentsPage } from '../pages/CommitmentsPage'
import { ReportPage } from '../pages/ReportPage'
import { SurveyPage } from '../pages/SurveyPage'
import { VisitsPage } from '../pages/VisitsPage'
import { DocumentsPage } from '../pages/DocumentsPage'
import { HomePage } from '../pages/HomePage'
import { LoginPage } from '../pages/LoginPage'
import { NoticesPage } from '../pages/NoticesPage'
import { ObligationsPage } from '../pages/ObligationsPage'
import { PeoplePage } from '../pages/PeoplePage'
import { ProcurementPage } from '../pages/ProcurementPage'
import { ProcurementsPage } from '../pages/ProcurementsPage'
import { TicketPage } from '../pages/TicketPage'
import { TicketsPage } from '../pages/TicketsPage'
import { UnitsPage } from '../pages/UnitsPage'
import { ImportPage } from '../pages/ImportPage'
import { features } from './features'
import { Layout } from './Layout'
import { session } from './session'
import { Loading } from '../components/ui'

/** The reference of the components exists only while developing: the published site neither routes to it nor carries its code. */
const DesignPage = import.meta.env.DEV ? lazy(() => import('../pages/DesignPage').then((m) => ({ default: m.DesignPage }))) : null

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Session, permission or "not found" errors do not get better on retry.
        retry: (count, error) => !(error instanceof ApiError && [401, 403, 404].includes(error.status)) && count < 2,
        refetchOnWindowFocus: true,
      },
    },
  })
}

function useSession() {
  return useSyncExternalStore(session.subscribe, () => session.token())
}

/** The administrator session belongs to no building, so each side of the site takes only its own kind. */
function RequireKind({ admin, children }: { admin: boolean; children: ReactNode }) {
  useSession()
  if (session.isAdmin() !== admin) return <Navigate to={admin ? '/' : '/admin'} replace />
  return children
}

function RequireSession({ children }: { children: ReactNode }) {
  const token = useSession()
  const location = useLocation()
  if (!token) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  return children
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/admin" element={<RequireSession><RequireKind admin><AdminPage /></RequireKind></RequireSession>} />
      <Route element={<RequireSession><RequireKind admin={false}><Layout /></RequireKind></RequireSession>}>
        <Route index element={<HomePage />} />
        <Route path="tickets" element={<TicketsPage />} />
        <Route path="tickets/:id" element={<TicketPage />} />
        {features.accounts && <Route path="accounts" element={<AccountsPage />} />}
        {features.accounts && <Route path="accounts/panel" element={<FinancePanelPage />} />}
        {features.accounts && <Route path="accounts/summary" element={<MonthSummaryPage />} />}
        {features.accounts && <Route path="accounts/import" element={<ImportStatementPage />} />}
        {features.procurements && <Route path="procurements" element={<ProcurementsPage />} />}
        {features.procurements && <Route path="procurements/:id" element={<ProcurementPage />} />}
        <Route path="conversations" element={<ConversationsPage />} />
        <Route path="conversations/:userId" element={<ConversationPage />} />
        <Route path="notices" element={<NoticesPage />} />
        <Route path="obligations" element={<ObligationsPage />} />
        {features.documents && <Route path="documents" element={<DocumentsPage />} />}
        <Route path="info" element={<InfoPage />} />
        <Route path="reservations" element={<ReservationsPage />} />
        <Route path="areas" element={<AreasPage />} />
        <Route path="areas/:id" element={<AreaPage />} />
        <Route path="commitments" element={<CommitmentsPage />} />
        <Route path="report" element={<ReportPage />} />
        {features.visits && <Route path="visits" element={<VisitsPage />} />}
        {features.survey && <Route path="survey" element={<SurveyPage />} />}
        <Route path="units" element={<UnitsPage />} />
        <Route path="units/import" element={<ImportPage />} />
        <Route path="people" element={<PeoplePage />} />
        {DesignPage && <Route path="design" element={<Suspense fallback={<Loading />}><DesignPage /></Suspense>} />}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

export function App({ client = createQueryClient() }: { client?: QueryClient }) {
  return (
    <QueryClientProvider client={client}>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </QueryClientProvider>
  )
}
