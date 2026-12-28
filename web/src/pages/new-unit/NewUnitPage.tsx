import Box from '@mui/material/Box'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { errorMessage } from '../../api/client'
import { useCreateUnits, useUnitMap } from '../../api/queries'
import { Permission } from '../../api/types'
import { useAddress } from '../../app/routing/address'
import { useCurrentUser } from '../../app/session/me'
import { Button } from '../../components/design-system/button/Button'
import { Card } from '../../components/design-system/card/Card'
import { Column } from '../../components/design-system/column/Column'
import { DetailHeader } from '../../components/design-system/detail-header/DetailHeader'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Field } from '../../components/design-system/field/Field'
import { Input } from '../../components/design-system/input/Input'
import { Page } from '../../components/design-system/page/Page'
import { Row } from '../../components/design-system/row/Row'
import { Select } from '../../components/design-system/select/Select'
import { Skeleton } from '../../components/design-system/skeleton/Skeleton'
import { CondoField } from '../../components/features/units/CondoField'
import { blockLabel, blockWordLabel, unitsAddress } from '../../lib/units'

/** The choice of the tower select that opens the field for a tower the building does not have yet. */
const another = '\u0000new'

/**
 * Adds one unit: its condo, when the building has more than one, its tower, among the ones that exist or a new one,
 * and its number.
 * @remarks "Add" goes back to the list; "Add and register the resident" opens the unit, where its people are added.
 */
export function NewUnitPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const navigate = useNavigate()
  const address = useAddress()
  const [part, setPart] = useState(address.text('part'))
  const [tower, setTower] = useState<string | null>(null)
  const [named, setNamed] = useState('')
  const [number, setNumber] = useState('')
  const [missing, setMissing] = useState(false)
  const [exists, setExists] = useState(false)
  const building = useUnitMap(part, '')
  const create = useCreateUnits()
  const back = unitsAddress(address.text('part'), address.text('block'))

  if (!me.can(Permission.UnitsWrite)) {
    return <Page><DetailHeader back="/units" backLabel={t('Units')} title={t('One unit')} /><EmptyState>{t('Only the management team adds units.')}</EmptyState></Page>
  }
  if (building.isPending) return <Page><Skeleton rows={3} label={t('Loading the units')} /></Page>
  if (building.isError) return <Page><DetailHeader back={back} backLabel={t('Units')} title={t('One unit')} /><ErrorNote>{errorMessage(building.error)}</ErrorNote></Page>

  const { blockWord: word, parts, blocks } = building.data
  const towers = blocks.filter((block) => block !== '')
  const asked = address.text('block')
  const chosen = tower ?? (towers.includes(asked) ? asked : towers[0] ?? another)
  const block = towers.length === 0 || chosen === another ? named.trim() : chosen
  const wordLabel = blockWordLabel(word)

  async function add(then: 'list' | 'unit') {
    setExists(false)
    setMissing(number.trim() === '')
    if (number.trim() === '') return
    const result = await create.mutateAsync({ part: building.data!.part, block, numbers: [number.trim()] }).catch(() => null)
    if (!result) return
    if (result.created === 0) { setExists(true); return }
    const notice = t('Unit {{unit}} was added.', { unit: number.trim().toUpperCase() })
    void navigate(then === 'unit' && result.ids[0] ? `/units/${result.ids[0]}` : unitsAddress(building.data!.part, block), { state: { notice } })
  }

  return (
    <Page>
      <DetailHeader back={back} backLabel={t('Units')} title={t('One unit')} />
      <Card>
        <Box component="form" noValidate onSubmit={(event) => { event.preventDefault(); void add('list') }} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Row spacing={2}>
            {parts.length > 1 && (
              <Column sm={12} md={4}>
                <CondoField parts={parts} value={building.data.part} onChange={(value) => { setPart(value); setTower(null) }} />
              </Column>
            )}
            {towers.length > 0 && (
              <Column sm={6} md={4}>
                <Select id="tower" label={wordLabel} value={chosen} onChange={setTower}
                  options={[...towers.map((name) => ({ value: name, label: blockLabel(word, name) })), { value: another, label: word === 'Tower' ? t('Another tower…') : t('Another block…') }]} />
              </Column>
            )}
            {(towers.length === 0 || chosen === another) && (
              <Column sm={6} md={4}>
                <Field label={towers.length === 0 ? (word === 'Tower' ? t('Tower (optional)') : t('Block (optional)')) : (word === 'Tower' ? t('Name of the tower') : t('Name of the block'))} htmlFor="block"
                  hint={towers.length === 0 ? t('Leave empty in a single building.') : undefined}>
                  <Input id="block" value={named} onChange={(event) => setNamed(event.target.value)} maxLength={20} />
                </Field>
              </Column>
            )}
            <Column sm={6} md={4}>
              <Field label={t('Number')} htmlFor="number" error={missing ? t('Enter the number of the unit.') : exists ? t('This unit already exists.') : undefined}>
                <Input id="number" value={number} aria-invalid={missing || exists} onChange={(event) => setNumber(event.target.value)} maxLength={20} />
              </Field>
            </Column>
          </Row>
          {create.isError && <ErrorNote>{errorMessage(create.error)}</ErrorNote>}
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            <Button variant="contained" type="submit" fullWidth={false} disabled={create.isPending}>{t('Add')}</Button>
            <Button variant="outlined" color="inherit" disabled={create.isPending} onClick={() => void add('unit')}>{t('Add and register the resident')}</Button>
            <Button variant="text" color="inherit" to={back}>{t('Cancel')}</Button>
          </Box>
        </Box>
      </Card>
    </Page>
  )
}
