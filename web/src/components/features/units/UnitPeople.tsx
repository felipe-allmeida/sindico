import Box from '@mui/material/Box'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { useRemoveResident } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { Unit } from '../../../api/types'
import { Confirm } from '../../design-system/confirm/Confirm'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { kindLabel, unitLabel } from '../../../lib/labels'

type UnitPeopleProps = {
  unit: Unit
  names: Map<string, string>
  canWrite: boolean
}

/** The people of a unit, each with how they are linked to it, and for the team the way to take one out. */
export function UnitPeople({ unit, names, canWrite }: UnitPeopleProps): ReactElement {
  const { t } = useTranslation()
  const remove = useRemoveResident()
  const label = unitLabel(unit)

  return (
    <Box sx={{ minWidth: 0 }}>
      <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none', display: 'flex', flexWrap: 'wrap', columnGap: 2, rowGap: 0.25 }}>
        {unit.residents.length === 0 && <Box component="li" sx={{ color: 'text.secondary', typography: 'body2' }}>{t('Nobody linked')}</Box>}
        {unit.residents.map((r) => {
          const name = names.get(r.userId) ?? t('Person')
          return (
            <Box component="li" key={r.userId} sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, typography: 'body2', minWidth: 0 }}>
              <span><Box component="b" sx={{ fontWeight: 600 }}>{name}</Box> <Box component="span" sx={{ color: 'text.secondary' }}>· {kindLabel(r.kind)}</Box></span>
              {canWrite && (
                <Confirm as="icon" label="×" name={t('Remove {{name}} from unit {{unit}}', { name, unit: label })} yes={t('Yes, take it back')}
                  pending={remove.isPending} onConfirm={() => remove.mutate({ unitId: unit.id, userId: r.userId })} />
              )}
            </Box>
          )
        })}
      </Box>
      {remove.isError && <Box sx={{ mt: 1 }}><ErrorNote>{errorMessage(remove.error)}</ErrorNote></Box>}
    </Box>
  )
}
