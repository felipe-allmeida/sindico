import { useCallback, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { api, ApiError, errorMessage } from '../../../api/client'
import type { PersonCondo, Session } from '../../../api/types'
import { session } from '../../../app/session/session'

/** A step of the sign-in, under the name of the panel. */
export const stepSx = { mt: 2.5, display: 'flex', flexDirection: 'column', gap: 2 } as const

/** What proves who the person is, and where it is sent. The same proof goes again with the building chosen. */
export type Proof =
  | { path: '/auth/google'; body: { idToken: string } }
  | { path: '/auth/verify-code'; body: { email: string; code: string } }
  | { path: '/auth/password'; body: { email: string; password: string } }
  | { path: '/auth/apple'; body: { idToken: string } }
  | { path: '/auth/facebook'; body: { accessToken: string } }
  | { path: '/auth/access-link'; body: { token: string; password: string; condoId?: string } }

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

/**
 * Sends a proof and goes on: into the panel, or to the choice of the building. What the server refused is the failure.
 * @remarks `prove` stays the same function for the life of the step, so a provider can keep it as its callback.
 */
export function useProof(onChoose: (choice: CondoChoice) => void) {
  const enter = useEnter()
  const [failure, setFailure] = useState<string | null>(null)
  const latest = useRef({ enter, onChoose })
  latest.current = { enter, onChoose }

  const prove = useCallback(async (proof: Proof) => {
    setFailure(null)
    try {
      const result = await signInWith(proof)
      if ('condos' in result) latest.current.onChoose(result)
      else latest.current.enter(result)
    } catch (e) {
      setFailure(errorMessage(e))
    }
  }, [])

  return { failure, setFailure, prove }
}
