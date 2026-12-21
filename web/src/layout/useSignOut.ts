import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { api } from '../api/client'
import { session } from '../app/session/session'

/**
 * Ends the session on this tab, forgets what was loaded and goes to the sign-in. A device remembered for the building of the
 * session is ended on the server too; one of another building is only forgotten here.
 */
export function useSignOut(): () => void {
  const client = useQueryClient()
  const navigate = useNavigate()
  return () => {
    const device = session.device()
    if (device && device.condoId === session.get()?.condoId) void api(`/me/devices/${device.id}`, { method: 'DELETE' }).catch(() => undefined)
    session.forget()
    session.clear()
    client.clear()
    navigate('/login', { replace: true })
  }
}
