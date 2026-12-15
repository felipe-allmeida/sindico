import { useTranslation } from 'react-i18next'
import { useMembers, useUnits } from '../../../api/queries'
import { unitLabel } from '../../../lib/labels'

/**
 * Who opened the request, by name and units, as the team sees it. Only the team asks for the lists of people and
 * units; for anyone else the name is the neutral "person who opened it". found says whether the name is the person's
 * own, and not one of those neutral words.
 */
export function useOpener(userId: string, team: boolean): { name: string; homes: string[]; found: boolean } {
  const { t } = useTranslation()
  const members = useMembers(team)
  const units = useUnits(team)
  if (!team) return { name: t('Person who opened it'), homes: [], found: false }
  const member = members.data?.find((m) => m.userId === userId)
  const homes = (units.data ?? []).filter((u) => u.residents.some((r) => r.userId === userId)).map(unitLabel)
  return { name: member?.name ?? t('Person of the building'), homes, found: member !== undefined }
}
