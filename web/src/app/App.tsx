import type { ReactElement } from 'react'
import { BrowserRouter } from 'react-router'
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import { createQueryClient } from '../api/queryClient'
import { AppRoutes } from './routing/AppRoutes'

export type AppProps = {
  client?: QueryClient
}

/** The site: the requests to the API and the addresses of the browser around the screens. */
export function App({ client = createQueryClient() }: AppProps): ReactElement {
  return (
    <QueryClientProvider client={client}>
      {/* The panel answers under /app; the root of the address is the landing page. */}
      <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
        <AppRoutes />
      </BrowserRouter>
    </QueryClientProvider>
  )
}
