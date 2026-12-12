import type { ReactElement } from 'react'
import { Outlet, useLocation } from 'react-router'
import { useMe } from '../api/queries'
import { errorMessage } from '../api/client'
import { ErrorBoundary } from '../app/ErrorBoundary'
import { MeContext, withPermissions } from '../app/me'
import { ErrorNote } from '../components/base/ErrorNote'
import { Loading } from '../components/base/Loading'
import { ErrorFallback } from '../components/composed/ErrorFallback'
import { LayoutHeader } from './LayoutHeader'
import { LayoutNavigation } from './LayoutNavigation'

/** The building's panel around the screen of the address: the menu, the header and the screen itself. */
export function Layout(): ReactElement {
  const me = useMe()
  const location = useLocation()

  if (me.isPending) return <div className="p-8"><Loading /></div>
  if (me.isError) return <div className="p-8"><ErrorNote>{errorMessage(me.error)}</ErrorNote></div>

  return (
    <MeContext.Provider value={withPermissions(me.data)}>
      <div className="min-h-full md:grid md:grid-cols-[108px_minmax(0,1fr)] print:block">
        <LayoutNavigation />
        <div className="min-w-0">
          <LayoutHeader />
          <main className="px-4 pb-28 pt-5 md:px-8 md:pb-12 md:pt-7">
            {/* A screen that fails to draw leaves the menu and the header; going to another screen forgets the failure. */}
            <ErrorBoundary resetKey={location.pathname} fallback={(retry) => <ErrorFallback scope="page" onRecover={retry} />}>
              <Outlet />
            </ErrorBoundary>
          </main>
        </div>
      </div>
    </MeContext.Provider>
  )
}
