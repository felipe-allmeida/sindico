import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { useAssignResident } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { Member, ResidentKind } from '../../../api/types'
import { Button } from '../../design-system/button/Button'
import { Card } from '../../design-system/card/Card'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Select } from '../../design-system/select/Select'
import { kindLabel, kinds, unitLabel } from '../../../lib/labels'

type LinkPersonProps = {
  unit: { id: string; part: string; block: string; number: string }
  /** The people already linked to the unit, who are left out of the choice. */
  linked: readonly string[]
  members: Member[]
  onClose: () => void
}

/** Links a person already registered to a unit, saying how: owner, tenant, who lives there. */
export function LinkPerson({ unit, linked: already, members, onClose }: LinkPersonProps): ReactElement {
  const { t } = useTranslation()
  const assign = useAssignResident()
  const [userId, setUserId] = useState('')
  const [kind, setKind] = useState<ResidentKind>('Owner')
  const linked = new Set(already)
  const available = members.filter((m) => !linked.has(m.userId))

  async function link() {
    if (!userId) return
    const ok = await assign.mutateAsync({ unitId: unit.id, userId, kind }).then(() => true, () => false)
    if (ok) onClose()
  }

  return (
    <Card title={t('Link a person to unit {{unit}}', { unit: unitLabel(unit) })}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: 1.5 }}>
        {available.length === 0 ? (
          <Typography sx={{ flex: 1, color: 'text.secondary' }}>{t('Everyone registered is already linked to this unit. Register the person on the People screen first.')}</Typography>
        ) : (
          <>
            <Box sx={{ flex: '1 1 220px' }}>
              <Select id={`person-${unit.id}`} label={t('Person')} value={userId} onChange={setUserId}
                options={[{ value: '', label: t('Choose…') }, ...available.map((m) => ({ value: m.userId, label: m.name }))]} />
            </Box>
            <Box sx={{ flex: '1 1 180px' }}>
              <Select id={`kind-${unit.id}`} label={t('Relation to the unit')} value={kind} onChange={(chosen) => setKind(chosen as ResidentKind)}
                options={kinds.map((k) => ({ value: k, label: kindLabel(k) }))} />
            </Box>
            <Button variant="contained" onClick={link} disabled={!userId || assign.isPending}>{t('Link')}</Button>
          </>
        )}
        <Button variant="outlined" color="inherit" onClick={onClose}>{t('Cancel')}</Button>
      </Box>
      {assign.isError && <Box sx={{ mt: 1.5 }}><ErrorNote>{errorMessage(assign.error)}</ErrorNote></Box>}
    </Card>
  )
}
