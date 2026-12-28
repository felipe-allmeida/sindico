import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import type { Theme } from '@mui/material/styles'
import { useLocation } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useUnitMap } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission, type UnitFilter } from '../../api/types'
import { useAddress } from '../../app/routing/address'
import { useCurrentUser } from '../../app/session/me'
import { AddMenu } from '../../components/design-system/add-menu/AddMenu'
import { Button } from '../../components/design-system/button/Button'
import { Card } from '../../components/design-system/card/Card'
import { Done } from '../../components/design-system/done/Done'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { Page } from '../../components/design-system/page/Page'
import { SearchField } from '../../components/design-system/search-field/SearchField'
import { Segmented } from '../../components/design-system/segmented/Segmented'
import { Select } from '../../components/design-system/select/Select'
import { Skeleton } from '../../components/design-system/skeleton/Skeleton'
import { AddWays } from '../../components/features/units/AddWays'
import { addWays } from '../../components/features/units/unitWays'
import { FloorMap } from '../../components/features/units/FloorMap'
import { UnitCardList } from '../../components/features/units/UnitCardList'
import { partLabel } from '../../lib/labels'
import { blockLabel, blockWordLabel, groupLabel } from '../../lib/units'

const filters = ['', 'Empty', 'MissingPhone'] as const

/** The line of numbers with no pattern has the empty text as its group, which an address cannot tell from no line. */
const noPattern = 'x'

/**
 * The whole building, one tower at a time, floor by floor: a square for each unit, coloured by what it lacks.
 * @remarks The address keeps the condo, the tower, the line open, the filter and the search. A filter or a search
 * looks at the whole building and lists units with names, sixty at a time; names come only for who may read them. Up
 * to three condos and four towers (three on a phone) sit side by side; more become a list to choose from.
 */
export function UnitsPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const canWrite = me.can(Permission.UnitsWrite)
  const canNames = me.can(Permission.MembersRead)
  const wide = useMediaQuery((theme: Theme) => theme.breakpoints.up('md'), { noSsr: true })
  const said = (useLocation().state as { notice?: string } | null)?.notice
  const address = useAddress()
  const filter = address.oneOf('filter', filters, '')
  const query = address.text('q')
  const line = address.text('line')
  const map = useUnitMap(address.text('part'), address.text('block'))

  const building = map.data
  const word = building?.blockWord ?? 'Block'
  const across = canNames && (filter !== '' || query.trim() !== '')
  const group = line === noPattern ? '' : line
  const lineOpen = canNames && line !== '' && (building?.units.some((unit) => unit.group === group) ?? false)
  const ways = addWays(t, { part: building?.part ?? '', block: building?.block ?? '' }, canWrite && me.can(Permission.MembersManage))
  const blocks = building?.blocks ?? []
  const parts = building?.parts ?? []
  const sideBySide = wide ? 4 : 3
  const withPlace = parts.length > 0 || blocks.length > 1

  const choose = (values: Record<string, string | null>) => address.change({ line: null, ...values })

  return (
    <Page>
      <PageHeader title={t('Units')}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
          {said && <Done>{said}</Done>}
          {canWrite && building && building.counts.all > 0 && <AddMenu label={t('Add units')} items={ways} />}
        </Box>
      </PageHeader>

      {map.isPending && <Skeleton rows={6} label={t('Loading the units')} />}
      {map.isError && <ErrorNote>{errorMessage(map.error)}</ErrorNote>}

      {building && building.counts.all === 0 && parts.length === 0 && (canWrite ? (
        <Card title={t('The building has no units yet')}>
          <Typography sx={{ color: 'text.secondary', mb: 1.5 }}>{t('Choose how to add them. If the building has more than one condo, such as residential and commercial, say so first under "Building details", in the menu of the name of the building.')}</Typography>
          <AddWays label={t('Add units')} ways={ways} />
        </Card>
      ) : <EmptyState>{t('No units registered yet.')}</EmptyState>)}

      {building && (building.counts.all > 0 || parts.length > 0) && (
        <Card>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5, mb: 2 }}>
            {canNames && (
              <Box sx={{ display: 'flex', minWidth: 0, maxWidth: '100%' }}>
                <Segmented<'' | UnitFilter> label={t('Show')} value={filter} onChange={(value) => address.change({ filter: value })} options={[
                  { value: '', label: t('Every unit'), count: building.counts.all },
                  { value: 'Empty', label: t('Nobody in it'), count: building.counts.empty },
                  { value: 'MissingPhone', label: t('No telephone'), count: building.counts.missingPhone },
                ]} />
              </Box>
            )}
            {!across && parts.length > 1 && (parts.length <= 3 ? (
              <Box sx={{ display: 'flex', minWidth: 0, maxWidth: '100%' }}>
                <Segmented label={t('Condo')} value={building.part} onChange={(value) => choose({ part: value, block: null })}
                  options={parts.map((part) => ({ value: part, label: partLabel(part) }))} />
              </Box>
            ) : (
              <Box sx={{ flex: '0 1 220px' }}>
                <Select label={t('Condo')} hideLabel value={building.part} onChange={(value) => choose({ part: value, block: null })}
                  options={parts.map((part) => ({ value: part, label: partLabel(part) }))} />
              </Box>
            ))}
            {!across && blocks.length > 1 && (blocks.length <= sideBySide ? (
              <Box sx={{ display: 'flex', minWidth: 0, maxWidth: '100%' }}>
                <Segmented label={blockWordLabel(word)} value={building.block} onChange={(value) => choose({ block: value })}
                  options={blocks.map((block) => ({ value: block, label: blockLabel(word, block) }))} />
              </Box>
            ) : (
              <Box sx={{ flex: '0 1 180px' }}>
                <Select label={blockWordLabel(word)} hideLabel value={building.block} onChange={(value) => choose({ block: value })}
                  options={blocks.map((block) => ({ value: block, label: blockLabel(word, block) }))} />
              </Box>
            ))}
            {canNames && (
              <Box sx={{ display: 'flex', flex: '1 1 220px', justifyContent: 'flex-end', minWidth: 0 }}>
                <SearchField label={t('Unit or name')} value={query} onChange={(value) => address.change({ q: value })} />
              </Box>
            )}
          </Box>

          {across && (
            <UnitCardList cards={{ filter, q: query.trim() }} blockWord={word} withPlace={withPlace}
              empty={query.trim() !== '' ? t('No unit found. Check the number or the name typed.') : t('No unit lacks this.')}
              emptyAction={<Button variant="outlined" color="inherit" onClick={() => address.change({ q: null, filter: null })}>{t('See all units')}</Button>} />
          )}

          {!across && building.units.length === 0 && (canWrite ? (
            <Box>
              <Typography sx={{ color: 'text.secondary', mb: 1.5 }}>{t('No units in {{condo}} yet. Choose how to add them.', { condo: partLabel(building.part) })}</Typography>
              <AddWays label={t('Add units')} ways={ways} />
            </Box>
          ) : <EmptyState>{t('No units registered yet.')}</EmptyState>)}

          {!across && lineOpen && (
            <Box>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 2, mb: 1.5 }}>
                <Typography variant="title" component="h2">{groupLabel(group)}</Typography>
                <Button variant="text" onClick={() => address.change({ line: null })}>{group.startsWith('f') ? t('All floors') : t('All units')}</Button>
              </Box>
              <UnitCardList cards={{ part: building.part, block: building.block, group }} blockWord={word} withPlace={false} empty={t('No units registered yet.')} />
            </Box>
          )}

          {!across && !lineOpen && building.units.length > 0 && (
            <FloorMap units={building.units} onOpen={canNames ? (opened) => address.change({ line: opened === '' ? noPattern : opened }, { push: true }) : undefined} />
          )}
        </Card>
      )}
    </Page>
  )
}
