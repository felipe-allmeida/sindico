import { lazy, Suspense, useSyncExternalStore, type ReactElement, type ReactNode } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router'
import { Loading } from '../components/base/Loading'
import { Layout } from '../layout/Layout'
import { AdminPage } from '../pages/admin/AdminPage'
import { LoginPage } from '../pages/login/LoginPage'
import { isOn, routes } from './routes'
import { session } from './session'

/** The reference of the components exists only while developing: the published site neither routes to it nor carries its code. */
const DesignPage = import.meta.env.DEV ? lazy(() => import('../pages/DesignPage').then((m) => ({ default: m.DesignPage }))) : null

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
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/admin" element={<RequireSession><RequireKind admin><AdminPage /></RequireKind></RequireSession>} />
      <Route element={<RequireSession><RequireKind admin={false}><Layout /></RequireKind></RequireSession>}>
        {routes.filter(isOn).map(({ path, page: Page }) => path === '/'
          ? <Route key={path} index element={<Page />} />
          : <Route key={path} path={path.slice(1)} element={<Page />} />)}
        {DesignPage && <Route path="design" element={<Suspense fallback={<Loading />}><DesignPage /></Suspense>} />}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
