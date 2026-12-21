import { api, ApiError } from '../../api/client'
import type { Session } from '../../api/types'
import { session } from './session'

let pending: Promise<boolean> | null = null

/**
 * Trades the device remembered on this browser for a new session in its building, without a code.
 * @returns Whether there is a session now. A device the server refuses is forgotten; without a connection, or with a failure of
 * the server, it is kept for the next time.
 * @remarks Asking twice while the first answer is on its way waits for the same answer.
 */
export function renew(): Promise<boolean> {
  const device = session.device()
  if (!device) return Promise.resolve(false)
  pending ??= api<Session>('/auth/renew', { method: 'POST', body: { condoId: device.condoId, token: device.token } })
    .then(
      (next) => {
        session.set(next)
        return true
      },
      (e: unknown) => {
        if (e instanceof ApiError && e.status === 401) session.forget()
        return false
      },
    )
    .finally(() => {
      pending = null
    })
  return pending
}
