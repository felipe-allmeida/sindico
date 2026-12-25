import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import type { ReactElement } from 'react'
import { Link as RouterLink } from 'react-router'
import { useTranslation } from 'react-i18next'
import type { MapUnit } from '../../../api/types'
import { Icon } from '../../design-system/icon/Icon'
import { Tooltip } from '../../design-system/tooltip/Tooltip'
import { groupLabel, mapLines, unitState } from '../../../lib/units'

type FloorMapProps = {
  units: MapUnit[]
  /** Called with the group of the line whose names the person asks to see; left out for who may not read names. */
  onOpen?: (group: string) => void
}

/** How a square looks from what its unit lacks; the name of the square says the same in words. */
const looks = {
  lived: { bgcolor: 'primary.soft', border: 1, borderColor: 'divider', color: 'text.primary' },
  empty: { bgcolor: 'background.paper', border: 1, borderStyle: 'dashed', borderColor: 'text.disabled', color: 'text.secondary' },
  noPhone: { bgcolor: 'warning.soft', border: 1, borderColor: 'warning.main', color: 'text.primary' },
} as const

const lookOf = (unit: MapUnit) => (unit.people === 0 ? looks.empty : unit.missingPhone ? looks.noPhone : looks.lived)

/** The three kinds of square, said in words under the map. */
function Legend(): ReactElement {
  const { t } = useTranslation()
  const kinds = [[looks.lived, t('With people')], [looks.empty, t('Nobody in it')], [looks.noPhone, t('Phone missing')]] as const
  return (
    <Box component="ul" sx={{ display: { xs: 'none', md: 'flex' }, flexWrap: 'wrap', gap: 2, m: 0, mt: 1.5, p: 0, listStyle: 'none', typography: 'body2', color: 'text.secondary' }}>
      {kinds.map(([look, name]) => (
        <Box component="li" key={name} sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}>
          <Box component="span" aria-hidden sx={{ ...look, width: 14, height: 14, borderRadius: 0.75 }} />{name}
        </Box>
      ))}
    </Box>
  )
}

/**
 * One tower drawn line by line: a floor, or fifty numbers of a row of houses, with one square for each unit.
 * @remarks The square carries only the number; its colour and its name say whether nobody is in the unit or a phone
 * is missing, and no name of a person comes with the map. On a phone the lines are a list, each with what it lacks,
 * and the squares stay out: touching a line shows its units.
 */
export function FloorMap({ units, onOpen }: FloorMapProps): ReactElement {
  const { t } = useTranslation()
  const lines = mapLines(units)

  return (
    <Box>
      <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none', display: 'grid', gap: { xs: 0, md: 0.75 } }}>
        {lines.map((line) => {
          const name = groupLabel(line.group)
          const empty = line.units.filter((u) => u.people === 0).length
          const noPhone = line.units.filter((u) => u.missingPhone).length
          const summary = [
            t('{{count}} units', { count: line.units.length }),
            empty > 0 ? t('{{count}} with nobody', { count: empty }) : '',
            noPhone > 0 ? t('{{count}} with no telephone', { count: noPhone }) : '',
          ].filter(Boolean).join(' · ')
          return (
            <Box component="li" key={line.group} sx={{
              display: 'grid', gridTemplateColumns: { xs: '1fr', md: '104px minmax(0, 1fr)' }, alignItems: 'start', columnGap: 1,
              borderBottom: { xs: 1, md: 0 }, borderColor: { xs: 'divider' }, '&:last-of-type': { borderBottom: 0 },
            }}>
              {onOpen ? (
                <ButtonBase onClick={() => onOpen(line.group)} aria-label={t('See the names: {{line}}', { line: name })} sx={{
                  justifyContent: 'space-between', gap: 1, minHeight: { xs: 54, md: 36 }, px: { xs: 0, md: 0.5 }, borderRadius: 1, textAlign: 'left',
                  typography: 'body2', fontWeight: 600, color: { xs: 'text.primary', md: 'primary.main' }, '&:hover': { bgcolor: 'primary.soft' },
                }}>
                  <Box component="span" sx={{ minWidth: 0 }}>
                    <Box component="span" sx={{ display: 'block', typography: { xs: 'body1', md: 'body2' }, fontWeight: 600 }}>{name}</Box>
                    <Box component="span" sx={{ display: { xs: 'block', md: 'none' }, typography: 'caption', color: 'text.secondary' }}>{summary}</Box>
                  </Box>
                  <Box component="span" sx={{ display: { xs: 'flex', md: 'none' }, color: 'text.secondary' }}><Icon name="Chevron" size={18} /></Box>
                </ButtonBase>
              ) : (
                <Box sx={{ py: 1, typography: 'body2', fontWeight: 600 }}>
                  {name}
                  <Box component="span" sx={{ display: { xs: 'block', md: 'none' }, typography: 'caption', color: 'text.secondary', fontWeight: 400 }}>{summary}</Box>
                </Box>
              )}
              <Box sx={{ display: { xs: 'none', md: 'grid' }, gridTemplateColumns: 'repeat(auto-fill, minmax(56px, 1fr))', gap: 0.5 }}>
                {line.units.map((unit) => (
                  <Tooltip key={unit.id} title={unitState(unit)} describeChild={false}>
                    <ButtonBase component={RouterLink} to={`/units/${unit.id}`} aria-label={t('Unit {{unit}}, {{state}}', { unit: unit.number, state: unitState(unit) })} sx={{
                      ...lookOf(unit), minHeight: 36, px: 0.5, borderRadius: 1, typography: 'body2', fontVariantNumeric: 'tabular-nums',
                      overflow: 'hidden', whiteSpace: 'nowrap', '&:hover': { borderColor: 'primary.main' },
                    }}>
                      {unit.number}
                    </ButtonBase>
                  </Tooltip>
                ))}
              </Box>
            </Box>
          )
        })}
      </Box>
      <Legend />
    </Box>
  )
}
