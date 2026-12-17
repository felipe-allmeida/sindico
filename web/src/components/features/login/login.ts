import { useLocation, useNavigate } from 'react-router'
import { api, ApiError } from '../../../api/client'
import type { PersonCondo, Session } from '../../../api/types'
import { session } from '../../../app/session/session'
import { deviceName } from '../../../lib/device'

/** A step of the sign-in, under the name of the panel. */
export const stepSx = { mt: 2.5, display: 'flex', flexDirection: 'column', gap: 2 } as const

/** Whether to remember this device, and how it is named in the list of remembered devices. */
export type Remember = { remember?: true; deviceName?: string }

/**
 * What proves who the person is, and where it is sent, with the choice of remembering the device. The same proof goes again
 * with the building chosen.
 */
export type Proof =
  | { path: '/auth/google'; body: { idToken: string } & Remember }
  | { path: '/auth/verify-code'; body: { email: string; code: string } & Remember }

/** The fields that ask the server to remember this device, or none. */
export function rememberThisDevice(remember: boolean): Remember {
  return remember ? { remember: true, deviceName: deviceName(navigator.userAgent) } : {}
}

/** A proven person of more than one building, who still has to say which one to open. */
export type CondoChoice = { proof: Proof; condos: PersonCondo[] }

/** Sends the proof; the answer is the session, or the buildings to choose from. */
export async function signInWith(proof: Proof): Promise<Session | CondoChoice> {
  try {
    return await api<Session>(proof.path, { method: 'POST', body: proof.body })
  } catch (e) {
    if (e instanceof ApiError && e.code === 'auth.condo_required' && Array.isArray(e.problem.condos)) return { proof, condos: e.problem.condos as PersonCondo[] }
    throw e
  }
}

/** Opens the screen the person asked for, or the first one of their kind of session. */
export function useEnter() {
  const navigate = useNavigate()
  const location = useLocation()
  return (result: Session) => {
    session.set(result)
    const from = (location.state as { from?: string } | null)?.from
    navigate(result.role === 'Admin' ? '/admin' : from && from !== '/login' && from !== '/admin' ? from : '/', { replace: true })
  }
}
