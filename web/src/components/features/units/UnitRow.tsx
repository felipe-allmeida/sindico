import { type ReactElement, useState } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import { useAssignResident, useRemoveResident } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { Member, ResidentKind, Unit } from '../../../api/types'
import { Button } from '../../design-system/button/Button'
import { Confirm } from '../../design-system/confirm/Confirm'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { ListItem } from '../../design-system/list-item/ListItem'
import { Select } from '../../design-system/select/Select'
import { kindLabel, kinds, unitLabel } from '../../../lib/labels'

type UnitRowProps = {
  unit: Unit
  names: Map<string, string>
  members: Member[]
  canWrite: boolean
}

export function UnitRow({ unit, names, members, canWrite }: UnitRowProps): ReactElement {
  const { t } = useTranslation()
  const assign = useAssignResident()
  const remove = useRemoveResident()
  const [linking, setLinking] = useState(false)
  const [userId, setUserId] = useState('')
  const [kind, setKind] = useState<ResidentKind>('Owner')
  const label = unitLabel(unit)
  const linked = new Set(unit.residents.map((r) => r.userId))
  const available = members.filter((m) => !linked.has(m.userId))
  const failure = assign.error ?? remove.error

  async function link() {
    if (!userId) return
    const ok = await assign.mutateAsync({ unitId: unit.id, userId, kind }).then(() => true, () => false)
    if (ok) { setLinking(false); setUserId('') }
  }

  return (
    <ListItem><Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 2, rowGap: 1 }}>
        <Typography component="b" variant="title" sx={{ width: 80 }}>{unit.number}</Typography>
        <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none', display: 'flex', minWidth: 0, flex: 1, flexWrap: 'wrap', gap: 1 }}>
          {unit.residents.length === 0 && <Box component="li" sx={{ color: 'text.secondary' }}>{t('Nobody linked')}</Box>}
          {unit.residents.map((r) => {
            const name = names.get(r.userId) ?? t('Person')
            return (
              <Box component="li" key={r.userId} sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, borderRadius: 999, border: 1, borderColor: 'divider', py: 0.5, pl: 1.5, pr: 0.75, typography: 'body2' }}>
                <span><Box component="b" sx={{ fontWeight: 600 }}>{name}</Box> <Box component="span" sx={{ color: 'text.secondary' }}>· {kindLabel(r.kind)}</Box></span>
                {canWrite && (
                  <Confirm as="icon" label="×" name={t('Remove {{name}} from unit {{unit}}', { name, unit: label })} yes={t('Yes, take it back')}
                    pending={remove.isPending} onConfirm={() => remove.mutate({ unitId: unit.id, userId: r.userId })} sx={{ pr: 0.75 }} />
                )}
              </Box>
            )
          })}
        </Box>
        {canWrite && !linking && (
          <Button variant="outlined" color="inherit" size="small" onClick={() => setLinking(true)}
            aria-label={t('Link a person to unit {{unit}}', { unit: label })}>{t('Link person')}</Button>
        )}
      </Box>

      {linking && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: 1.5, borderRadius: 1.5, bgcolor: 'background.default', p: 1.5 }}>
          {available.length === 0 ? (
            <Typography sx={{ flex: 1, color: 'text.secondary' }}>{t('Everyone registered is already linked to this unit. Register the person on the People screen first.')}</Typography>
          ) : (
            <>
              <Select id={`person-${unit.id}`} label={t('Person')} value={userId} onChange={setUserId}
                options={[{ value: '', label: t('Choose…') }, ...available.map((m) => ({ value: m.userId, label: m.name }))]} />
              <Select id={`kind-${unit.id}`} label={t('Relation to the unit')} value={kind} onChange={(chosen) => setKind(chosen as ResidentKind)}
                options={kinds.map((k) => ({ value: k, label: kindLabel(k) }))} />
              <Button variant="contained" onClick={link} disabled={!userId || assign.isPending}>{t('Link')}</Button>
            </>
          )}
          <Button variant="outlined" color="inherit" onClick={() => setLinking(false)}>{t('Cancel')}</Button>
        </Box>
      )}
      {failure && <ErrorNote>{errorMessage(failure)}</ErrorNote>}
    </Box></ListItem>
  )
}
