import { describe, expect, it } from 'vitest'
import { ApiError } from './client'
import { createQueryClient } from './queryClient'

const retry = createQueryClient().getDefaultOptions().queries!.retry as (count: number, error: Error) => boolean

describe('query client', () => {
  it.each([401, 403, 404, 429])('does not try again after %i, which a retry does not fix', (status) => {
    expect(retry(0, new ApiError(status, 'x', null))).toBe(false)
  })

  it('tries a failed request again twice at most', () => {
    const error = new ApiError(500, 'x', null)
    expect([0, 1, 2].map((count) => retry(count, error))).toEqual([true, true, false])
  })

  it('tries again after an error that did not come from the API', () => {
    expect(retry(0, new TypeError('Failed to fetch'))).toBe(true)
  })
})
