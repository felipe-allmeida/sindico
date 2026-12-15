import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { useSwitchCondo } from '../api/queries'
import { useCurrentUser } from '../app/session/me'
import { session } from '../app/session/session'
import type { PersonCondo } from '../api/types'

export type GoToCondo = {
  /** The buildings the person can be in now, the current one always among them. */
  condos: PersonCondo[]
  go: (condoId: string) => void
  isPending: boolean
  /** Why the last try failed, or null. */
  error: Error | null
}

/**
 * The buildings of the person and the way from one to another, which forgets what was loaded and opens Home.
 * @remarks An administrator who entered a building is there as a visitor: only that building is listed, and the way out is back to all.
 */
export function useGoToCondo(): GoToCondo {
  const me = useCurrentUser()
  const client = useQueryClient()
  const navigate = useNavigate()
  const change = useSwitchCondo()
  const member = me.condos.some((condo) => condo.id === me.condoId)

  return {
    condos: member ? me.condos : [{ id: me.condoId, name: me.condoName, role: me.role }],
    go: (condoId) => change.mutate(condoId, {
      onSuccess: (next) => {
        client.clear()
        session.set(next)
        navigate('/', { replace: true })
      },
    }),
    isPending: change.isPending,
    error: change.error,
  }
}
