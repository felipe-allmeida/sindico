import type { ReactElement } from 'react'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import { useMembers, usePollTurnout, useUnits } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import { Permission, type Poll } from '../../../api/types'
import { useCurrentUser } from '../../../app/session/me'
import { unitLabel } from '../../../lib/labels'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Loading } from '../../design-system/loading/Loading'

type TurnoutProps = {
  poll: Poll
}

/**
 * Which units or people voted and which did not, for the team to remind who is missing. The API answers only who,
 * never what anybody chose.
 */
export function Turnout({ poll }: TurnoutProps): ReactElement {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const byUnit = poll.counting === 'Unit'
  const turnout = usePollTurnout(poll.id, true)
  const units = useUnits(me.can(Permission.UnitsRead))
  const members = useMembers(!byUnit && me.can(Permission.MembersRead))

  if (turnout.isPending) return <Loading />
  if (turnout.isError) return <ErrorNote>{errorMessage(turnout.error)}</ErrorNote>

  const unitNames = new Map((units.data ?? []).map((unit) => [unit.id, unitLabel(unit)]))
  const voterNames = byUnit ? unitNames : new Map((members.data ?? []).map((member) => [member.userId, member.name]))
  const list = (ids: string[], names: Map<string, string>) => ids.map((id) => names.get(id) ?? t('Unknown'))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).join(', ')
  const { voted, missing, unitsWithoutVoter } = turnout.data

  return (
    <Stack component="section" aria-label={t('Who voted')} sx={{ gap: 1, borderRadius: 1, border: 1, borderColor: 'divider', p: 1.5 }}>
      <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
        <b>{t('Voted ({{total}}):', { total: voted.length })}</b> {voted.length === 0 ? t('nobody yet') : list(voted, voterNames)}
      </Typography>
      <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
        <b>{t('Not yet ({{total}}):', { total: missing.length })}</b> {missing.length === 0 ? t('nobody') : list(missing, voterNames)}
      </Typography>
      {unitsWithoutVoter.length > 0 && (
        <Typography variant="caption" component="p" sx={{ color: 'text.secondary', overflowWrap: 'anywhere' }}>
          {t('Units with nobody who can vote: {{units}}.', { units: list(unitsWithoutVoter, unitNames) })}
        </Typography>
      )}
    </Stack>
  )
}
