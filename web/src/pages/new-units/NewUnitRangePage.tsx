import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { errorMessage } from '../../api/client'
import { useCreateUnitRange, useUnitLayout, useUnitPlan } from '../../api/queries'
import { Permission, type UnitRange } from '../../api/types'
import { useAddress } from '../../app/routing/address'
import { useCurrentUser } from '../../app/session/me'
import { Button } from '../../components/design-system/button/Button'
import { Card } from '../../components/design-system/card/Card'
import { Checkbox } from '../../components/design-system/checkbox/Checkbox'
import { Column } from '../../components/design-system/column/Column'
import { DetailHeader } from '../../components/design-system/detail-header/DetailHeader'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Field } from '../../components/design-system/field/Field'
import { Input } from '../../components/design-system/input/Input'
import { Page } from '../../components/design-system/page/Page'
import { RadioGroup } from '../../components/design-system/radio-group/RadioGroup'
import { Row } from '../../components/design-system/row/Row'
import { Split } from '../../components/design-system/split/Split'
import { CondoField } from '../../components/features/units/CondoField'
import { blockLabel, blockWordPlural, groupLabel, unitsAddress } from '../../lib/units'

/** The floors the preview lists before it sums the rest in one line. */
const floorsShown = 40

/** What was typed, after the person stops typing for a moment, so the preview is not asked at every letter. */
function useSettled<T>(value: T, wait = 300): T {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), wait)
    return () => clearTimeout(timer)
  }, [value, wait])
  return settled
}

/**
 * Adds several units at once: the towers, the first and the last unit and the numbers that do not exist.
 * @remarks Nothing is saved before the person confirms: the screen shows, floor by floor and tower by tower, what
 * would be created and what already exists, as the server reads the range. From 101 to 217 it supposes floors and lets
 * the person say the numbers run in sequence; when only one reading is possible it does not ask. A tower can be left
 * out of the list before saving.
 */
export function NewUnitRangePage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const navigate = useNavigate()
  const address = useAddress()
  const layout = useUnitLayout()
  const create = useCreateUnitRange()
  const [typed, setTyped] = useState<UnitRange>({ part: address.text('part'), blocks: address.text('block'), first: '', last: '', mode: '', missing: '' })
  const [left, setLeft] = useState<readonly string[]>([])
  const back = unitsAddress(address.text('part'), address.text('block'))
  const parts = (layout.data?.parts ?? []).map((part) => part.name)
  const word = layout.data?.blockWord ?? 'Block'
  const range = { ...typed, part: parts.length > 1 ? (parts.includes(typed.part) ? typed.part : parts[0]!) : '' }
  const key = JSON.stringify(range)
  const settled = useSettled(key)
  const plan = useUnitPlan(useMemo(() => JSON.parse(settled) as UnitRange, [settled]))
  const ready = range.first.trim() !== '' && range.last.trim() !== ''
  const read = ready && settled === key && plan.data && !plan.isError && !plan.isPlaceholderData ? plan.data : null
  const kept = read ? read.blocks.filter((line) => !left.includes(line.block)) : []
  const fresh = kept.reduce((sum, line) => sum + line.fresh, 0)
  const existing = kept.reduce((sum, line) => sum + line.existing, 0)

  if (!me.can(Permission.UnitsWrite)) {
    return <Page><DetailHeader back="/units" backLabel={t('Units')} title={t('Several at once')} /><EmptyState>{t('Only the management team adds units.')}</EmptyState></Page>
  }

  const set = (values: Partial<UnitRange>) => { setTyped((current) => ({ ...current, ...values })); setLeft([]) }

  async function save() {
    if (!read || fresh === 0) return
    const blocks = left.length === 0 ? range.blocks : kept.map((line) => line.block).join(', ')
    const saved = await create.mutateAsync({ ...range, blocks, mode: read.mode }).catch(() => null)
    if (saved) void navigate(unitsAddress(range.part, kept[0]?.block ?? ''), { state: { notice: t('{{count}} units created.', { count: saved.fresh }) } })
  }

  return (
    <Page>
      <DetailHeader back={back} backLabel={t('Units')} title={t('Several at once')}>
        <Typography sx={{ color: 'text.secondary' }}>{t('Towers that differ from each other are added one at a time.')}</Typography>
      </DetailHeader>
      <Split asideWidth={460} aside={(
        <Card title={t('What will be created')}>
          {!ready && <Typography sx={{ color: 'text.secondary' }}>{t('Type the first and the last unit to see the list before saving.')}</Typography>}
          {ready && plan.isError && <ErrorNote>{errorMessage(plan.error)}</ErrorNote>}
          {read && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box component="ul" aria-label={t('Floor by floor')} sx={{ m: 0, p: 0, listStyle: 'none', typography: 'body2' }}>
                {read.floors.slice(0, floorsShown).map((floor) => (
                  <Box component="li" key={`${floor.floor}-${floor.first}`} sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, py: 0.5, borderBottom: 1, borderColor: 'divider' }}>
                    <span>
                      {floor.floor !== null && <Box component="b" sx={{ fontWeight: 600 }}>{groupLabel(`f${floor.floor}`)}: </Box>}
                      {floor.first === floor.last ? floor.first : t('{{first}} to {{last}}', { first: floor.first, last: floor.last })}
                    </span>
                    <Box component="span" sx={{ color: 'text.secondary', whiteSpace: 'nowrap' }}>{t('{{count}} units', { count: floor.count })}</Box>
                  </Box>
                ))}
                {read.floors.length > floorsShown && <Box component="li" sx={{ py: 0.5, color: 'text.secondary' }}>{t('and {{count}} more floors', { count: read.floors.length - floorsShown })}</Box>}
              </Box>
              {read.outside.length > 0 && <Typography variant="body2" sx={{ color: 'warning.dark' }}>{t('Not in this range: {{numbers}}', { numbers: read.outside.join(', ') })}</Typography>}
              {(read.blocks.length > 1 || read.blocks[0]?.block !== '') && <Box component="ul" aria-label={blockWordPlural(word)} sx={{ m: 0, p: 0, listStyle: 'none' }}>
                {read.blocks.map((line) => {
                  const counts = `${t('{{count}} new', { count: line.fresh })} · ${t('{{count}} already exist', { count: line.existing })}`
                  return (
                    <Box component="li" key={line.block} sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 2 }}>
                      {read.blocks.length > 1
                        ? <Checkbox label={blockLabel(word, line.block)} checked={!left.includes(line.block)}
                            onChange={(_, checked) => setLeft(checked ? left.filter((block) => block !== line.block) : [...left, line.block])} />
                        : line.block !== '' && <Box component="b" sx={{ fontWeight: 600 }}>{blockLabel(word, line.block)}</Box>}
                      <Box component="span" sx={{ typography: 'body2', color: 'text.secondary' }}>{counts}</Box>
                    </Box>
                  )
                })}
              </Box>}
              <Typography role="status" sx={{ fontWeight: 600 }}>
                {t('{{count}} new units', { count: fresh })}{existing > 0 && ` · ${t('{{count}} already exist', { count: existing })}`}
              </Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('Nothing is saved before you confirm, and nobody is told.')}</Typography>
            </Box>
          )}
        </Card>
      )}>
        <Card>
          <Box component="form" noValidate onSubmit={(event) => { event.preventDefault(); void save() }} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <CondoField parts={parts} value={range.part} onChange={(part) => set({ part })} />
            <Field label={t('{{towers}} (optional)', { towers: blockWordPlural(word) })} htmlFor="blocks" hint={t('"A, B", "A-F" or "1-12". Leave empty in a single building.')}>
              <Input id="blocks" value={typed.blocks} onChange={(event) => set({ blocks: event.target.value })} maxLength={200} />
            </Field>
            <Row spacing={2}>
              <Column xs={6}>
                <Field label={t('First unit')} htmlFor="first"><Input id="first" value={typed.first} onChange={(event) => set({ first: event.target.value })} maxLength={20} /></Field>
              </Column>
              <Column xs={6}>
                <Field label={t('Last unit')} htmlFor="last"><Input id="last" value={typed.last} onChange={(event) => set({ last: event.target.value })} maxLength={20} /></Field>
              </Column>
            </Row>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>{t('From 101 to 1017 the system understands 10 floors with 17 units each.')}</Typography>
            {read?.canChooseMode && (
              <RadioGroup row label={t('How the numbers run')} value={read.mode} onChange={(_, value) => set({ mode: value as UnitRange['mode'] })}
                options={[{ value: 'Floor', label: t('By floor') }, { value: 'Sequence', label: t('In sequence') }]} />
            )}
            <Field label={t('Numbers that do not exist (optional)')} htmlFor="missing" hint={t('Separate with commas, such as 113, 213.')}>
              <Input id="missing" value={typed.missing} onChange={(event) => set({ missing: event.target.value })} maxLength={2000} />
            </Field>
            {create.isError && <ErrorNote>{errorMessage(create.error)}</ErrorNote>}
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              <Button variant="contained" type="submit" fullWidth={false} disabled={!read || fresh === 0 || create.isPending || settled !== key || plan.isFetching}>
                {read && fresh > 0 ? t('Create {{count}} units', { count: fresh }) : t('Create units')}
              </Button>
              <Button variant="text" color="inherit" to={back}>{t('Cancel')}</Button>
            </Box>
          </Box>
        </Card>
      </Split>
    </Page>
  )
}
