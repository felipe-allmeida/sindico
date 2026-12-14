import Box from '@mui/material/Box'
import { Suspense, useSyncExternalStore, type ReactElement, type ReactNode } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router'
import { Loading } from '../components/base/Loading'
import { Layout } from '../layout/Layout'
import { isOn, routes } from './routes'
import { screen } from './screen'
import { session } from './session'

const AdminPage = screen(() => import('../pages/admin/AdminPage'), 'AdminPage')
const LoginPage = screen(() => import('../pages/login/LoginPage'), 'LoginPage')

/** The reference of the components exists only while developing: the published site neither routes to it nor carries its code. */
const DesignPage = import.meta.env.DEV ? screen(() => import('../pages/DesignPage'), 'DesignPage') : null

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

/** The screens of the site, with who may reach them: the sign-in, the administrator and the building's panel from routes.tsx. */
export function AppRoutes(): ReactElement {
  return (
    // The sign-in and the administrator wait here for their code; the screens of the panel wait inside it.
    <Suspense fallback={<Box sx={{ p: 4 }}><Loading /></Box>}>
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/admin" element={<RequireSession><RequireKind admin><AdminPage /></RequireKind></RequireSession>} />
      <Route element={<RequireSession><RequireKind admin={false}><Layout /></RequireKind></RequireSession>}>
        {routes.filter(isOn).map(({ path, page: Page }) => path === '/'
          ? <Route key={path} index element={<Page />} />
          : <Route key={path} path={path.slice(1)} element={<Page />} />)}
        {DesignPage && <Route path="design" element={<DesignPage />} />}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
    </Suspense>
  )
}
