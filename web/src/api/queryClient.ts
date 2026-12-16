import { QueryClient } from '@tanstack/react-query'
import { ApiError } from './client'

/** The cache of the requests to the API, with when a failed request is tried again and when the data is fetched anew. */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Session, permission, "not found" or "too many attempts" errors do not get better on retry.
        retry: (count, error) => !(error instanceof ApiError && [401, 403, 404, 429].includes(error.status)) && count < 2,
        refetchOnWindowFocus: true,
      },
    },
  })
}
