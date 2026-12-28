import Box from '@mui/material/Box'
import type { ReactElement, ReactNode } from 'react'
import { Link as RouterLink } from 'react-router'
import { useTranslation } from 'react-i18next'
import { errorMessage } from '../../../api/client'
import { useUnitCards, type UnitCardsQuery } from '../../../api/queries'
import type { BlockWord, UnitCard } from '../../../api/types'
import { Button } from '../../design-system/button/Button'
import { EmptyState } from '../../design-system/empty-state/EmptyState'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Icon } from '../../design-system/icon/Icon'
import { Skeleton } from '../../design-system/skeleton/Skeleton'
import { StatusTag } from '../../design-system/status-tag/StatusTag'
import { kindLabel, partLabel } from '../../../lib/labels'
import { blockLabel } from '../../../lib/units'

type UnitCardListProps = {
  cards: UnitCardsQuery
  blockWord: BlockWord
  /** True when the list crosses towers or condos, so each unit says where it is. */
  withPlace: boolean
  /** What to say, and to offer, when nothing is found. */
  empty: ReactNode
  emptyAction?: ReactNode
}

/** Where a unit is, for a list that crosses the building: "Residencial, Torre B". */
const placeOf = (unit: UnitCard, word: BlockWord): string =>
  [unit.part ? partLabel(unit.part) : '', unit.block ? blockLabel(word, unit.block) : ''].filter(Boolean).join(', ')

/**
 * The units of a floor, of a filter or of a search, each with the names of its people, sixty at a time.
 * @remarks An owner of a unit with a tenant or a short-stay operator shows as not living there. A phone number never
 * comes here: the card only says that one is missing.
 */
export function UnitCardList({ cards, blockWord, withPlace, empty, emptyAction }: UnitCardListProps): ReactElement {
  const { t } = useTranslation()
  const found = useUnitCards(cards)
  const units = found.data?.pages.flatMap((page) => page.units) ?? []
  const total = found.data?.pages[0]?.total ?? 0

  if (found.isPending) return <Skeleton rows={4} label={t('Loading the units')} />
  if (found.isError) return <ErrorNote>{errorMessage(found.error)}</ErrorNote>
  if (units.length === 0) return <EmptyState action={emptyAction}>{empty}</EmptyState>

  return (
    <Box>
      <Box component="ul" aria-label={t('Units found')} sx={{ m: 0, p: 0, listStyle: 'none', display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(auto-fill, minmax(250px, 1fr))' }, gap: { xs: 0, sm: 1 } }}>
        {units.map((unit) => {
          const place = withPlace ? placeOf(unit, blockWord) : ''
          const missing = unit.people.filter((p) => p.missingPhone).length
          return (
            <Box component="li" key={unit.id} sx={{ minWidth: 0, borderBottom: { xs: 1, sm: 0 }, borderColor: { xs: 'divider' }, '&:last-of-type': { borderBottom: 0 } }}>
              <Box component={RouterLink} to={`/units/${unit.id}`} sx={{
                display: 'flex', alignItems: 'center', gap: 1, height: '100%', minHeight: 54, px: { xs: 0, sm: 1.5 }, py: 1, borderRadius: 1,
                border: { xs: 0, sm: 1 }, borderColor: { sm: 'divider' }, borderStyle: { sm: unit.people.length === 0 ? 'dashed' : 'solid' },
                color: 'text.primary', textDecoration: 'none', '&:hover': { bgcolor: 'primary.soft' },
              }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 1, rowGap: 0.25 }}>
                    <Box component="b" sx={{ typography: 'body1', fontWeight: 600 }}>{unit.number}</Box>
                    {place && <Box component="span" sx={{ typography: 'caption', color: 'text.secondary' }}>{place}</Box>}
                    {missing > 0 && <StatusTag tone="wait">{t('{{count}} with no telephone', { count: missing })}</StatusTag>}
                  </Box>
                  {unit.people.length === 0 && <Box sx={{ typography: 'body2', color: 'text.secondary' }}>{t('Nobody registered')}</Box>}
                  {unit.people.map((person) => (
                    <Box key={person.userId} sx={{ typography: 'body2', overflowWrap: 'anywhere' }}>
                      {person.name}
                      <Box component="span" sx={{ color: 'text.secondary' }}> · {kindLabel(person.kind)}{person.livesHere ? '' : ` · ${t('does not live here')}`}</Box>
                    </Box>
                  ))}
                </Box>
                <Box component="span" sx={{ display: 'flex', flex: 'none', color: 'text.secondary' }}><Icon name="Chevron" size={18} /></Box>
              </Box>
            </Box>
          )
        })}
      </Box>
      {units.length < total && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5, mt: 1.5 }}>
          <Box component="span" sx={{ typography: 'body2', color: 'text.secondary' }}>{t('{{shown}} of {{total}}', { shown: units.length, total: total.toLocaleString('pt-BR') })}</Box>
          <Button variant="outlined" color="inherit" disabled={found.isFetchingNextPage} onClick={() => void found.fetchNextPage()}>{t('Show more')}</Button>
        </Box>
      )}
    </Box>
  )
}
