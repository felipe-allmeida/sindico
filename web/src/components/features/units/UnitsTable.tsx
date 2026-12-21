import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import type { Unit } from '../../../api/types'
import { Button } from '../../design-system/button/Button'
import { DataTable } from '../../design-system/data-table/DataTable'
import { List } from '../../design-system/list/List'
import { ListItem } from '../../design-system/list-item/ListItem'
import { partLabel, unitLabel } from '../../../lib/labels'
import { UnitPeople } from './UnitPeople'

type UnitsTableProps = {
  units: Unit[]
  names: Map<string, string>
  canWrite: boolean
  /** Whether the screen is wide: a table there, one line per unit on a phone. */
  wide: boolean
  onLink: (unit: Unit) => void
  onEdit: (unit: Unit) => void
}

/** The units of a page of the list: a table on a wide screen, and on a phone one line per unit with its people under the number. */
export function UnitsTable({ units, names, canWrite, wide, onLink, onEdit }: UnitsTableProps): ReactElement {
  const { t } = useTranslation()
  const placeOf = (unit: Unit) => [unit.part ? partLabel(unit.part) : '', unit.block ? t('Block {{block}}', { block: unit.block }) : ''].filter(Boolean).join(' · ')
  const hasPlace = units.some((u) => u.part || u.block)
  const unitActions = (unit: Unit) => canWrite && (
    <Box sx={{ display: 'inline-flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 1 }}>
      <Button variant="outlined" color="inherit" size="small" onClick={() => onLink(unit)}
        aria-label={t('Link a person to unit {{unit}}', { unit: unitLabel(unit) })}>{t('Link person')}</Button>
      <Button variant="outlined" color="inherit" size="small" onClick={() => onEdit(unit)}
        aria-label={t('Correct unit {{unit}}', { unit: unitLabel(unit) })}>{t('Correct')}</Button>
    </Box>
  )

  if (wide) {
    return (
      <DataTable caption={t('Units')} rows={units} getRowId={(u) => u.id} columns={[
        { id: 'number', header: t('Unit'), rowHeader: true, renderCell: (u) => <Box component="b" sx={{ fontWeight: 600 }}>{u.number}</Box> },
        ...(hasPlace ? [{ id: 'place', header: t('Block'), renderCell: (u: Unit) => placeOf(u) }] : []),
        { id: 'people', header: t('People'), renderCell: (u) => <UnitPeople unit={u} names={names} canWrite={canWrite} /> },
        ...(canWrite ? [{ id: 'link', header: '', align: 'right' as const, renderCell: (u: Unit) => unitActions(u) }] : []),
      ]} />
    )
  }

  return (
    <List dividers aria-label={t('Units')}>
      {units.map((unit) => (
        <ListItem key={unit.id}>
          <Box sx={{ display: 'grid', gridTemplateColumns: '64px minmax(0, 1fr)', columnGap: 1.5, rowGap: 1, alignItems: 'start' }}>
            <Box>
              <Typography component="b" variant="title" sx={{ display: 'block', fontWeight: 600 }}>{unit.number}</Typography>
              {placeOf(unit) && <Typography variant="caption" sx={{ color: 'text.secondary' }}>{placeOf(unit)}</Typography>}
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 1, minWidth: 0 }}>
              <UnitPeople unit={unit} names={names} canWrite={canWrite} />
              {unitActions(unit)}
            </Box>
          </Box>
        </ListItem>
      ))}
    </List>
  )
}
