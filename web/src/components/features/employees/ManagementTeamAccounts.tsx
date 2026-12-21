import useMediaQuery from '@mui/material/useMediaQuery'
import type { Theme } from '@mui/material/styles'
import { useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { errorMessage } from '../../../api/client'
import { useMembers } from '../../../api/queries'
import type { Unit } from '../../../api/types'
import { useCurrentUser } from '../../../app/session/me'
import { unitLabel } from '../../../lib/labels'
import { Card } from '../../design-system/card/Card'
import { Done, useDone } from '../../design-system/done/Done'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { EditPerson } from '../people/EditPerson'
import { PeopleCard, type PersonUnit } from '../people/PeopleCard'

type ManagementTeamAccountsProps = { units?: Unit[] }

/** Keeps the existing team accounts manageable from the management area. */
export function ManagementTeamAccounts({ units }: ManagementTeamAccountsProps): ReactElement | null {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const members = useMembers()
  const wide = useMediaQuery((theme: Theme) => theme.breakpoints.up('md'), { noSsr: true })
  const [editing, setEditing] = useState<string | null>(null)
  const [notice, setNotice] = useDone()
  const team = members.data?.filter((member) => member.role === 'Staff') ?? []
  const edited = team.find((member) => member.userId === editing)
  const unitsOf = new Map<string, PersonUnit[]>()
  for (const unit of units ?? []) {
    for (const resident of unit.residents) {
      const previous = unitsOf.get(resident.userId) ?? []
      unitsOf.set(resident.userId, [...previous, { label: unitLabel(unit), kind: resident.kind }])
    }
  }

  if (members.isError) return <ErrorNote>{errorMessage(members.error)}</ErrorNote>
  if (!team.length && !notice) return null

  return (
    <>
      {edited && <EditPerson key={edited.userId} member={edited} actorRole={me.role} onClose={() => setEditing(null)}
        onDone={(message) => { setEditing(null); setNotice(message) }} />}
      <Card title={t('Management team')}>
        {notice && <Done>{notice}</Done>}
        {team.length > 0 && <PeopleCard members={team} label={t('Management team')} canManage unitsOf={unitsOf} wide={wide} meId={me.userId}
          onEdit={(member) => { setEditing(member.userId); setNotice(null) }} />}
      </Card>
    </>
  )
}
