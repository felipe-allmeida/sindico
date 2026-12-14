import { createContext, useContext } from 'react'
import type { Me } from '../../api/types'

export interface MeValue extends Me {
  can: (permission: string) => boolean
}

export const MeContext = createContext<MeValue | null>(null)

export function useCurrentUser(): MeValue {
  const me = useContext(MeContext)
  if (!me) throw new Error('useCurrentUser must be used inside the panel layout.')
  return me
}

export function withPermissions(me: Me): MeValue {
  const set = new Set(me.permissions)
  return { ...me, can: (p) => set.has(p) }
}
