import Box from '@mui/material/Box'
import { Suspense, type ReactElement } from 'react'
import { Outlet, useLocation } from 'react-router'
import { useMe } from '../api/queries'
import { errorMessage } from '../api/client'
import { ErrorBoundary } from '../app/ErrorBoundary'
import { MeContext, withPermissions } from '../app/session/me'
import { ErrorNote } from '../components/design-system/error-note/ErrorNote'
import { Loading } from '../components/design-system/loading/Loading'
import { addButtonMark } from '../components/design-system/add-button/AddButton'
import { ErrorFallback } from '../components/design-system/error-fallback/ErrorFallback'
import { LayoutHeader } from './LayoutHeader'
import { LayoutNavigation } from './LayoutNavigation'

/** The building's panel around the screen of the address: the menu, the header and the screen itself. */
export function Layout(): ReactElement {
  const me = useMe()
  const location = useLocation()

  if (me.isPending) return <Box sx={{ p: 4 }}><Loading /></Box>
  if (me.isError) return <Box sx={{ p: 4 }}><ErrorNote>{errorMessage(me.error)}</ErrorNote></Box>

  return (
    <MeContext.Provider value={withPermissions(me.data)}>
      <Box sx={{ minHeight: '100%', display: { md: 'grid' }, gridTemplateColumns: { md: '232px minmax(0,1fr)' }, '@media print': { display: 'block' } }}>
        <LayoutNavigation />
        <Box sx={{ minWidth: 0 }}>
          <LayoutHeader />
          {/* On a phone the screen ends above the bar of the menu, and higher when the round button to add floats over it, so the last item is not covered. */}
          <Box component="main" sx={{ px: { xs: 1.75, md: 3 }, pt: { xs: 1.75, md: 2.5 }, pb: { xs: 12, md: 5 }, [`&:has([${addButtonMark}="shown"])`]: { pb: { xs: 20, md: 5 } } }}>
            {/* A screen that fails to draw leaves the menu and the header; going to another screen forgets the failure. */}
            <ErrorBoundary resetKey={location.pathname} fallback={(retry) => <ErrorFallback scope="page" onRecover={retry} />}>
              {/* The code of a screen comes when it is first opened; the menu and the header stay meanwhile. */}
              <Suspense fallback={<Loading />}>
                <Outlet />
              </Suspense>
            </ErrorBoundary>
          </Box>
        </Box>
      </Box>
    </MeContext.Provider>
  )
}
