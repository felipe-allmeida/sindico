import type { ReactElement } from 'react'
import { BrowserRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ApiError } from '../api/client'
import { AppRoutes } from './AppRoutes'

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

/** The site: the requests to the API and the addresses of the browser around the screens. */
export function App({ client = createQueryClient() }: { client?: QueryClient }): ReactElement {
  return (
    <QueryClientProvider client={client}>
      {/* The panel answers under /app; the root of the address is the landing page. */}
      <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
        <AppRoutes />
      </BrowserRouter>
    </QueryClientProvider>
  )
}
