import { useLocation, useNavigate } from 'react-router'
import type { Session } from '../../../api/types'
import { session } from '../../../app/session/session'

/** A step of the sign-in, under the name of the panel. */
export const stepSx = { mt: 2.5, display: 'flex', flexDirection: 'column', gap: 2 } as const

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
