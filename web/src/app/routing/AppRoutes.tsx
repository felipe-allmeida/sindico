import Box from '@mui/material/Box'
import { Suspense, useEffect, useState, useSyncExternalStore, type ReactElement, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, Route, Routes, useLocation } from 'react-router'
import { Loading } from '../../components/design-system/loading/Loading'
import { signInTips } from '../../components/features/login/tips'
import { AuthLayout } from '../../layout/AuthLayout'
import { Layout } from '../../layout/Layout'
import { PublicLayout } from '../../layout/PublicLayout'
import { startPanelClarity } from '../clarity'
import { isOn, routes } from './routes'
import { screen } from './screen'
import { renew } from '../session/renew'
import { session } from '../session/session'

const AccessPage = screen(() => import('../../pages/access/AccessPage'), 'AccessPage')
const AdminPage = screen(() => import('../../pages/admin/AdminPage'), 'AdminPage')
const LoginPage = screen(() => import('../../pages/login/LoginPage'), 'LoginPage')
const NotFoundPage = screen(() => import('../../pages/not-found/NotFoundPage'), 'NotFoundPage')

/** The reference of the components exists only while developing: the published site neither routes to it nor carries its code. */
const DesignPage = import.meta.env.DEV ? screen(() => import('../../pages/design/DesignPage'), 'DesignPage') : null

function useSession() {
  return useSyncExternalStore(session.subscribe, () => session.token())
}

/** The administrator session belongs to no building, so each side of the site takes only its own kind. */
function RequireKind({ admin, children }: { admin: boolean; children: ReactNode }) {
  useSession()
  if (session.isAdmin() !== admin) return <Navigate to={admin ? '/' : '/admin'} replace />
  return children
}

/** A remembered device trades its token for a new session while the panel waits; refused, it goes to the sign-in. */
function Renew({ from }: { from: string }) {
  const [refused, setRefused] = useState(false)
  useEffect(() => {
    let active = true
    void renew().then((renewed) => {
      if (active && !renewed) setRefused(true)
    })
    return () => {
      active = false
    }
  }, [])
  if (refused) return <Navigate to="/login" replace state={{ from }} />
  return <Box sx={{ p: 4 }}><Loading /></Box>
}

function RequireSession({ children }: { children: ReactNode }) {
  const token = useSession()
  const location = useLocation()
  const from = location.pathname + location.search
  // The access-link screen is outside this guard. Tracking can start when it navigates into the panel.
  useEffect(() => {
    if (token) startPanelClarity()
  }, [token, location.hash])
  if (!token) return session.device() ? <Renew from={from} /> : <Navigate to="/login" replace state={{ from }} />
  return children
}

/** The panel of the building of the session. Going to another building draws it anew, so nothing typed or loaded in one shows in the other. */
function BuildingPanel() {
  useSession()
  return <Layout key={session.get()?.condoId} />
}

/** The frame of the sign-in, with the tips about the screens of the parts of the pilot that are on. */
function SignInFrame() {
  const { t } = useTranslation()
  return <AuthLayout tips={signInTips(t)} />
}

/**
 * The screens of the site, with who may reach them: the sign-in, the access link and the page not found, open to anyone; the administrator;
 * and the building's panel from routes.tsx.
 */
export function AppRoutes(): ReactElement {
  return (
    // The sign-in and the administrator wait here for their code; the screens of the panel wait inside it.
    <Suspense fallback={<Box sx={{ p: 4 }}><Loading /></Box>}>
    <Routes>
      <Route element={<SignInFrame />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/access" element={<AccessPage />} />
      </Route>
      <Route element={<PublicLayout />}>
        {/* An address the site does not have, with or without a session. */}
        <Route path="*" element={<NotFoundPage />} />
      </Route>
      <Route path="/admin" element={<RequireSession><RequireKind admin><AdminPage /></RequireKind></RequireSession>} />
      <Route element={<RequireSession><RequireKind admin={false}><BuildingPanel /></RequireKind></RequireSession>}>
        {routes.filter(isOn).map(({ path, page: Page }) => path === '/'
          ? <Route key={path} index element={<Page />} />
          : <Route key={path} path={path.slice(1)} element={<Page />} />)}
        {DesignPage && <Route path="design" element={<DesignPage />} />}
      </Route>
    </Routes>
    </Suspense>
  )
}
