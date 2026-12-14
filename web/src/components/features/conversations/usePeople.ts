import { useMembers, useUnits } from '../../../api/queries'
import { Permission } from '../../../api/types'
import { useCurrentUser } from '../../../app/session/me'
import { unitLabel } from '../../../lib/labels'

/** Names and units of the people, for whoever may read them. */
export function usePeople() {
  const me = useCurrentUser()
  const members = useMembers(me.can(Permission.MembersRead))
  const units = useUnits(me.can(Permission.UnitsRead))
  const names = new Map((members.data ?? []).map((m) => [m.userId, m.name]))
  const unitsOf = new Map<string, string[]>()
  for (const unit of units.data ?? [])
    for (const r of unit.residents) unitsOf.set(r.userId, [...(unitsOf.get(r.userId) ?? []), unitLabel(unit)])
  return { names, unitsOf }
}
