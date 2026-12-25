import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { errorMessage } from '../../api/client'
import { useSaveUnitLayout, useUnitLayout } from '../../api/queries'
import { Permission, type BlockWord, type UnitLayout } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { Button } from '../../components/design-system/button/Button'
import { Card } from '../../components/design-system/card/Card'
import { Done, useDone } from '../../components/design-system/done/Done'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Field } from '../../components/design-system/field/Field'
import { Input } from '../../components/design-system/input/Input'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { Page } from '../../components/design-system/page/Page'
import { RadioGroup } from '../../components/design-system/radio-group/RadioGroup'
import { Skeleton } from '../../components/design-system/skeleton/Skeleton'
import { partLabel } from '../../lib/labels'

/** A condo as the form holds it: the one registered, by its id, or a new one, with a key of the screen. */
type Line = { key: string; id: string | null; name: string; units: number }

type CondosFormProps = { layout: UnitLayout }

/** The form of the building details, started from what is saved. */
function CondosForm({ layout }: CondosFormProps) {
  const { t } = useTranslation()
  const save = useSaveUnitLayout()
  const [notice, setNotice] = useDone()
  const [many, setMany] = useState(layout.parts.length > 0)
  const [word, setWord] = useState<BlockWord>(layout.blockWord)
  const [added, setAdded] = useState(0)
  const [lines, setLines] = useState<Line[]>(layout.parts.map((part) => ({ key: part.id, id: part.id, name: partLabel(part.name), units: part.units })))
  // A building that had one condo and gets more: its units go to the first of the list, so none is left without one.
  const adopting = layout.parts.length === 0 && layout.units > 0
  const shown = lines.length >= 2 ? lines : [...lines, ...Array.from({ length: 2 - lines.length }, (_, i) => ({ key: `first-${i}`, id: null, name: '', units: 0 }))]

  const change = (key: string, name: string) => setLines(shown.map((line) => (line.key === key ? { ...line, name } : line)))

  async function submit() {
    const body = { blockWord: word, parts: many ? shown.filter((line) => line.name.trim() !== '' || line.id !== null).map((line) => ({ id: line.id, name: line.name })) : [] }
    const saved = await save.mutateAsync(body).catch(() => null)
    if (!saved) return
    setLines(saved.parts.map((part) => ({ key: part.id, id: part.id, name: partLabel(part.name), units: part.units })))
    setMany(saved.parts.length > 0)
    setNotice(t('Saved'))
  }

  return (
    <Box component="form" noValidate onSubmit={(event) => { event.preventDefault(); void submit() }} sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Card title={t('Condos')}>
        <Typography sx={{ color: 'text.secondary', mb: 1.5 }}>
          {t('Some buildings hold more than one condo, such as residential, commercial and parking, each with its own accounts. Who is of a unit sees the accounts of its condo and the general account.')}
        </Typography>
        <RadioGroup row label={t('How many condos the building has')} value={many ? 'many' : 'one'} onChange={(_, value) => setMany(value === 'many')}
          options={[{ value: 'one', label: t('Only one') }, { value: 'many', label: t('More than one') }]} />
        {many && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, mt: 1.5 }}>
            {shown.map((line, index) => (
              <Box key={line.key} sx={{ display: 'flex', alignItems: 'flex-end', gap: 1 }}>
                <Box sx={{ flex: '1 1 0', minWidth: 0, maxWidth: 420 }}>
                  <Field label={t('Condo {{number}}', { number: index + 1 })} htmlFor={`condo-${line.key}`}
                    hint={adopting && index === 0 ? t('The {{count}} units of today stay here.', { count: layout.units })
                      : line.units > 0 ? t('{{count}} units', { count: line.units }) : undefined}>
                    <Input id={`condo-${line.key}`} value={line.name} maxLength={20} onChange={(event) => change(line.key, event.target.value)} />
                  </Field>
                </Box>
                {line.units === 0 && !(adopting && index === 0) && shown.length > 2 && (
                  <Button variant="text" color="inherit" aria-label={t('Remove condo {{number}}', { number: index + 1 })} onClick={() => setLines(shown.filter((other) => other.key !== line.key))}>{t('Remove')}</Button>
                )}
              </Box>
            ))}
            <Box>
              <Button variant="outlined" color="inherit" disabled={shown.length >= 20}
                onClick={() => { setLines([...shown, { key: `new-${added}`, id: null, name: '', units: 0 }]); setAdded(added + 1) }}>{t('Add condo')}</Button>
            </Box>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>{t('Correcting a name changes it in every unit and account of the condo. A condo with units is not removed.')}</Typography>
          </Box>
        )}
      </Card>

      <Card title={t('Towers or blocks')}>
        <RadioGroup row label={t('The building has')} value={word} onChange={(_, value) => setWord(value as BlockWord)}
          options={[{ value: 'Tower', label: t('Towers') }, { value: 'Block', label: t('Blocks') }]} />
      </Card>

      {save.isError && <ErrorNote>{errorMessage(save.error)}</ErrorNote>}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
        <Button variant="contained" type="submit" fullWidth={false} disabled={save.isPending}>{t('Save')}</Button>
        {notice && <Done>{notice}</Done>}
      </Box>
    </Box>
  )
}

/**
 * What the building is made of: its condos and how it calls its constructions.
 * @remarks Reached from the menu of the name of the building. The condos are registered here before any unit is
 * added to them: the forms of the units only choose among these. Going back to one condo is refused by the server
 * while there are units in more than one.
 */
export function BuildingDataPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const can = me.can(Permission.UnitsWrite)
  const layout = useUnitLayout(can)

  return (
    <Page>
      <PageHeader title={t('Building details')} description={me.condoName} />
      {!can && <EmptyState>{t('Only the management team changes the building details.')}</EmptyState>}
      {can && layout.isPending && <Skeleton rows={4} label={t('Loading the building details')} />}
      {can && layout.isError && <ErrorNote>{errorMessage(layout.error)}</ErrorNote>}
      {can && layout.data && <CondosForm layout={layout.data} />}
    </Page>
  )
}
