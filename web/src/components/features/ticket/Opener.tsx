import { useTranslation } from 'react-i18next'
import { useMembers, useUnits } from '../../../api/queries'
import { unitLabel } from '../../../lib/labels'

/**
 * Who opened the request, by name and units, as the team sees it. Only the team asks for the lists of people and
 * units; for anyone else the name is the neutral "person who opened it".
 */
export function useOpener(userId: string, team: boolean): { name: string; homes: string[] } {
  const { t } = useTranslation()
  const members = useMembers(team)
  const units = useUnits(team)
  if (!team) return { name: t('Person who opened it'), homes: [] }
  const name = members.data?.find((m) => m.userId === userId)?.name ?? t('Person of the building')
  const homes = (units.data ?? []).filter((u) => u.residents.some((r) => r.userId === userId)).map(unitLabel)
  return { name, homes }
}
