import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { partLabel } from '../../lib/labels'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { useAssignResident, useCreateUnits, useMembers, useRemoveResident, useUnits } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission, type Member, type ResidentKind, type Unit } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { Button } from '../../components/design-system/button/Button'
import { Card } from '../../components/design-system/card/Card'
import { Confirm } from '../../components/design-system/confirm/Confirm'
import { Done, useDone } from '../../components/design-system/done/Done'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Field } from '../../components/design-system/field/Field'
import { Loading } from '../../components/design-system/loading/Loading'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { List } from '../../components/design-system/list/List'
import { ListItem } from '../../components/design-system/list-item/ListItem'
import { Input } from '../../components/design-system/input/Input'
import { Textarea } from '../../components/design-system/textarea/Textarea'
import { Select } from '../../components/design-system/select/Select'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { Page } from '../../components/design-system/page/Page'
import { kindLabel, kinds, unitLabel } from '../../lib/labels'
import { newUnitsSchema, type NewUnitsForm } from '../../lib/schemas'
import { parseUnitNumbers } from '../../lib/units'

export function UnitsPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const canWrite = me.can(Permission.UnitsWrite)
  const canImport = canWrite && me.can(Permission.MembersManage)
  const units = useUnits()
  const members = useMembers(me.can(Permission.MembersRead))
  const [adding, setAdding] = useState(false)
  const [notice, setNotice] = useDone()

  const blocks = new Map<string, Unit[]>()
  for (const unit of units.data ?? []) {
    const title = [unit.part ? partLabel(unit.part) : '', unit.block ? t('Block {{block}}', { block: unit.block }) : ''].filter(Boolean).join(' · ')
    blocks.set(title, [...(blocks.get(title) ?? []), unit])
  }
  const names = new Map((members.data ?? []).map((m) => [m.userId, m.name]))

  return (
    <Page>
      <PageHeader title={t('Units')} description={units.data && t('{{count}} units', { count: units.data.length })}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
          {notice && <Done>{notice}</Done>}
          {canImport && !adding && <Button variant="outlined" color="inherit" to="/units/import">{t('Import from a file')}</Button>}
          {canWrite && !adding && <Button variant="contained" onClick={() => { setAdding(true); setNotice(null) }}>{t('Add units')}</Button>}
        </Box>
      </PageHeader>

      {adding && <NewUnits onClose={() => setAdding(false)} onDone={(text) => { setNotice(text); setAdding(false) }} />}

      {units.isPending && <Loading />}
      {units.isError && <ErrorNote>{errorMessage(units.error)}</ErrorNote>}
      {units.data?.length === 0 && !adding && (
        <EmptyState action={canImport && <Button variant="contained" to="/units/import">{t('Import from a file')}</Button>}>{t('No units registered yet.')}</EmptyState>
      )}

      {[...blocks.entries()].map(([block, list]) => (
        <Card key={block} title={block || undefined}>
          <List dividers>
            {list.map((unit) => (
              <UnitRow key={unit.id} unit={unit} names={names} members={members.data ?? []} canWrite={canWrite} />
            ))}
          </List>
        </Card>
      ))}
    </Page>
  )
}

function NewUnits({ onClose, onDone }: { onClose: () => void; onDone: (notice: string) => void }) {
  const { t } = useTranslation()
  const create = useCreateUnits()
  const form = useForm<NewUnitsForm>({ resolver: zodResolver(newUnitsSchema), defaultValues: { part: '', block: '', numbers: '' } })
  const errors = form.formState.errors

  const submit = form.handleSubmit(async ({ part, block, numbers }) => {
    const result = await create.mutateAsync({ part, block, numbers: parseUnitNumbers(numbers) }).catch(() => null)
    if (!result) return
    const created = t('{{count}} units created.', { count: result.created })
    const skipped = result.alreadyExisting > 0 ? ' ' + t('{{count}} already existed.', { count: result.alreadyExisting }) : ''
    onDone(created + skipped)
  })

  return (
    <Card title={t('Add units')}>
      <Box component="form" onSubmit={submit} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Field label={t('Part of the building (optional)')} htmlFor="part" error={errors.part?.message}
          hint={t('For a building with more than one condo: Residencial, Comercial, Estacionamento. Leave empty in a single condo.')}>
          <Input id="part" sx={{ maxWidth: { sm: 280 } }} aria-invalid={!!errors.part} {...form.register('part')} />
        </Field>
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { sm: '180px minmax(0, 1fr)' } }}>
          <Field label={t('Block (optional)')} htmlFor="block" error={errors.block?.message} hint={t('Leave empty in a single building.')}>
            <Input id="block" aria-invalid={!!errors.block} {...form.register('block')} />
          </Field>
          <Field label={t('Unit numbers')} htmlFor="numbers" error={errors.numbers?.message}
            hint={t('Separate with commas. 101-104 creates 101, 102, 103 and 104.')}>
            <Textarea id="numbers" rows={2} aria-invalid={!!errors.numbers}
              aria-describedby={errors.numbers ? 'numbers-error' : undefined} {...form.register('numbers')} />
          </Field>
        </Box>
        {create.isError && <ErrorNote>{errorMessage(create.error)}</ErrorNote>}
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="contained" type="submit" fullWidth={false} disabled={create.isPending}>{t('Create units')}</Button>
          <Button variant="outlined" color="inherit" onClick={onClose}>{t('Cancel')}</Button>
        </Box>
      </Box>
    </Card>
  )
}

function UnitRow({ unit, names, members, canWrite }: { unit: Unit; names: Map<string, string>; members: Member[]; canWrite: boolean }) {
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
