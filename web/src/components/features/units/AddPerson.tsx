import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { zodResolver } from '@hookform/resolvers/zod'
import { useState, type ReactElement } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { errorMessage } from '../../../api/client'
import { useAddUnitPerson, useAssignResident } from '../../../api/queries'
import type { Member, ResidentKind } from '../../../api/types'
import { kindLabel, kinds } from '../../../lib/labels'
import { unitPersonSchema, type UnitPersonForm } from '../../../lib/schemas'
import { Button } from '../../design-system/button/Button'
import { Card } from '../../design-system/card/Card'
import { Column } from '../../design-system/column/Column'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'
import { Row } from '../../design-system/row/Row'
import { Select } from '../../design-system/select/Select'
import { folded } from './PageFooter'

type AddPersonProps = {
  unit: { id: string; number: string }
  /** The people already in the unit, who are not offered again. */
  linked: readonly string[]
  /** The people of the building, offered while the name is typed. */
  members: Member[]
  onClose: () => void
  /** Called with what to say once the person is in the unit. */
  onDone: (notice: string) => void
}

/** How many people of the building are offered under the name at once. */
const offered = 5

/**
 * Adds a person to a unit in one screen: name, phone, e-mail and how they relate to it.
 * @remarks While the name is typed, who is already in the building shows to be picked, so that nobody is registered
 * twice; a picked person is only linked. A new one is registered and linked by the server in one action.
 */
export function AddPerson({ unit, linked, members, onClose, onDone }: AddPersonProps): ReactElement {
  const { t } = useTranslation()
  const add = useAddUnitPerson()
  const assign = useAssignResident()
  const [picked, setPicked] = useState<Member | null>(null)
  const form = useForm<UnitPersonForm>({ resolver: zodResolver(unitPersonSchema), defaultValues: { name: '', email: '', phone: '', kind: 'Owner' } })
  const errors = form.formState.errors
  const typed = folded(form.watch('name').trim())
  const already = new Set(linked)
  const known = typed.length < 2 ? [] : members.filter((m) => !already.has(m.userId) && folded(m.name).includes(typed)).slice(0, offered)
  const busy = add.isPending || assign.isPending
  const failure = add.error ?? assign.error

  const kind = (
    <Controller control={form.control} name="kind" render={({ field }) => (
      <Select id="person-kind" label={t('Relation to the unit')} name={field.name} value={String(field.value)} onChange={field.onChange} onBlur={field.onBlur} inputRef={field.ref}
        options={kinds.map((k) => ({ value: k, label: kindLabel(k) }))} />
    )} />
  )

  async function link() {
    if (!picked) return
    const done = await assign.mutateAsync({ unitId: unit.id, userId: picked.userId, kind: form.getValues('kind') as ResidentKind }).then(() => true, () => false)
    if (done) onDone(t('{{name}} is now in unit {{unit}}.', { name: picked.name, unit: unit.number }))
  }

  const register = form.handleSubmit(async ({ name, email, phone, kind: chosen }) => {
    const person = await add.mutateAsync({ unitId: unit.id, name, email, kind: chosen as ResidentKind, ...(phone ? { phone } : {}) }).catch(() => null)
    if (!person) return
    onDone(person.added
      ? t('{{name}} was registered and is now in unit {{unit}}.', { name, unit: unit.number })
      : t('This e-mail was already registered, so the person was only added to unit {{unit}}.', { unit: unit.number }))
  })

  return (
    <Card title={t('Add a person to unit {{unit}}', { unit: unit.number })}>
      {picked ? (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box>
            <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{picked.name}</Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary', overflowWrap: 'anywhere' }}>{t('Already registered in the building')} · {picked.email}</Typography>
          </Box>
          <Row spacing={2}><Column sm={6}>{kind}</Column></Row>
          {failure && <ErrorNote>{errorMessage(failure)}</ErrorNote>}
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            <Button variant="contained" onClick={() => void link()} disabled={busy}>{t('Add person')}</Button>
            <Button variant="outlined" color="inherit" onClick={() => { assign.reset(); setPicked(null) }}>{t('Register someone else')}</Button>
            <Button variant="outlined" color="inherit" onClick={onClose}>{t('Cancel')}</Button>
          </Box>
        </Box>
      ) : (
        <Box component="form" onSubmit={register} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Row spacing={2}>
            <Column sm={6}>
              <Field label={t('Name')} htmlFor="person-name" error={errors.name?.message}>
                <Input id="person-name" autoComplete="off" aria-invalid={!!errors.name} {...form.register('name')} />
              </Field>
              {known.length > 0 && (
                <Box role="group" aria-label={t('Already registered in the building')} sx={{ mt: 1, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 0.5 }}>
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>{t('Already registered in the building. Pick the person instead of registering again:')}</Typography>
                  {known.map((m) => (
                    <Button key={m.userId} variant="text" size="small" onClick={() => { add.reset(); setPicked(m) }}>
                      {m.name} · {m.email}
                    </Button>
                  ))}
                </Box>
              )}
            </Column>
            <Column sm={6}>{kind}</Column>
            <Column sm={6}>
              <Field label={t('Phone with WhatsApp (optional)')} htmlFor="person-phone" error={errors.phone?.message}>
                <Input id="person-phone" type="tel" inputMode="tel" autoComplete="off" aria-invalid={!!errors.phone} {...form.register('phone')} />
              </Field>
            </Column>
            <Column sm={6}>
              <Field label={t('E-mail')} htmlFor="person-email" error={errors.email?.message} hint={t('It is how the person signs in.')}>
                <Input id="person-email" type="email" autoComplete="off" aria-invalid={!!errors.email} {...form.register('email')} />
              </Field>
            </Column>
          </Row>
          {failure && <ErrorNote>{errorMessage(failure)}</ErrorNote>}
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            <Button variant="contained" type="submit" fullWidth={false} disabled={busy}>{t('Add person')}</Button>
            <Button variant="outlined" color="inherit" onClick={onClose}>{t('Cancel')}</Button>
          </Box>
        </Box>
      )}
    </Card>
  )
}
