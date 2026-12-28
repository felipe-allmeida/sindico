import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { errorMessage } from '../../../api/client'
import { useLeaveUnit, useUnitExitPlan } from '../../../api/queries'
import type { Role, UnitExit } from '../../../api/types'
import { roleLabel } from '../../../lib/labels'
import { Button } from '../../design-system/button/Button'
import { Confirm } from '../../design-system/confirm/Confirm'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'

type LeaveUnitProps = {
  unit: { id: string; number: string }
  person: { userId: string; name: string; role: Role }
  /** Called with what to say once the person is out of the unit. */
  onDone: (notice: string) => void
}

/**
 * "Left the unit": takes a person out of a unit, after saying what that does to them.
 * @remarks The server decides and the question repeats it: with another unit, or with a role in the building, the
 * person keeps the access; a resident with no other unit loses it, and the bookings they had ahead are cancelled.
 * Nothing is asked of the server until the button is pressed. While it asks, the piece takes the whole line.
 */
export function LeaveUnit({ unit, person, onDone }: LeaveUnitProps): ReactElement {
  const { t } = useTranslation()
  const [asking, setAsking] = useState(false)
  const plan = useUnitExitPlan(unit.id, person.userId, asking)
  const leave = useLeaveUnit()
  const name = t('{{name}} left unit {{unit}}', { name: person.name, unit: unit.number })

  function consequence({ access, bookings }: UnitExit): string {
    if (access === 'OtherUnit') return t('{{name}} keeps the access, because they have another unit in the building.', { name: person.name })
    if (access === 'Role') return t('{{name}} keeps the access, as {{role}} of the building.', { name: person.name, role: roleLabel(person.role).toLowerCase() })
    const lost = t('{{name}} has no other unit in the building and loses the access to the panel and to the assistant.', { name: person.name })
    return bookings > 0 ? `${lost} ${t('{{count}} bookings ahead are cancelled.', { count: bookings })}` : lost
  }

  async function confirm() {
    const done = await leave.mutateAsync({ unitId: unit.id, userId: person.userId }).catch(() => null)
    if (!done) return
    setAsking(false)
    const base = { name: person.name, unit: unit.number }
    if (done.access !== 'Lost') onDone(t('{{name}} left unit {{unit}} and keeps the access.', base))
    else if (done.bookings > 0) onDone(t('{{name}} left unit {{unit}} and no longer has access. {{count}} bookings were cancelled.', { ...base, count: done.bookings }))
    else onDone(t('{{name}} left unit {{unit}} and no longer has access.', base))
  }

  if (!asking) return <Button variant="outlined" color="inherit" aria-label={name} onClick={() => { leave.reset(); setAsking(true) }}>{t('Left the unit')}</Button>

  return (
    <Box sx={{ flexBasis: '100%', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 1 }}>
      {plan.isPending && <Typography variant="body2" role="status" sx={{ color: 'text.secondary' }}>{t('Checking what changes for the person…')}</Typography>}
      {plan.isError && (
        <>
          <ErrorNote>{errorMessage(plan.error)}</ErrorNote>
          <Button variant="outlined" color="inherit" onClick={() => setAsking(false)}>{t('Go back')}</Button>
        </>
      )}
      {plan.data && (
        <Confirm asking label={t('Left the unit')} name={name} question={consequence(plan.data)} yes={t('Yes, left the unit')}
          pending={leave.isPending} onConfirm={() => void confirm()} onBack={() => setAsking(false)} />
      )}
      {leave.isError && <ErrorNote>{errorMessage(leave.error)}</ErrorNote>}
    </Box>
  )
}
