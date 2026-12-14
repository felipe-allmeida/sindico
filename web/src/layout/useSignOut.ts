import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { session } from '../app/session/session'

/** Ends the session on this tab, forgets what was loaded and goes to the sign-in. */
export function useSignOut(): () => void {
  const client = useQueryClient()
  const navigate = useNavigate()
  return () => {
    session.clear()
    client.clear()
    navigate('/login', { replace: true })
  }
}
