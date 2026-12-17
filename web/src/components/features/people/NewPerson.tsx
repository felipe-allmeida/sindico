import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { useAddMember, useAssignResident, useUnits } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import { Permission, type ResidentKind, type Role } from '../../../api/types'
import { useCurrentUser } from '../../../app/session/me'
import { Button } from '../../design-system/button/Button'
import { Card } from '../../design-system/card/Card'
import { Column } from '../../design-system/column/Column'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'
import { Row } from '../../design-system/row/Row'
import { Select } from '../../design-system/select/Select'
import { grantableRoles, kindLabel, kinds, roleLabel, unitLabel } from '../../../lib/labels'
import { newPersonSchema, type NewPersonForm } from '../../../lib/schemas'

type NewPersonProps = {
  onClose: () => void
  /** Called with the name and the id of the person once they are saved. */
  onDone: (name: string, userId: string) => void
}

export function NewPerson({ onClose, onDone }: NewPersonProps): ReactElement {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const add = useAddMember()
  const assign = useAssignResident()
  const units = useUnits(me.can(Permission.UnitsRead))
  const roles = grantableRoles(me.role)
  const form = useForm<NewPersonForm>({
    resolver: zodResolver(newPersonSchema),
    defaultValues: { name: '', email: '', role: 'Resident', phone: '', unitId: '', kind: 'Owner' },
  })
  const errors = form.formState.errors
  const failure = add.error ?? assign.error

  const submit = form.handleSubmit(async ({ name, email, role, phone, unitId, kind }) => {
    const person = await add.mutateAsync({ name, email, role: role as Role, ...(phone ? { phone } : {}) }).catch(() => null)
    if (!person) return
    if (unitId) {
      const linked = await assign.mutateAsync({ unitId, userId: person.userId, kind: kind as ResidentKind }).then(() => true, () => false)
      if (!linked) return
    }
    onDone(name, person.userId)
  })

  return (
    <Card>
      <Box component="form" onSubmit={submit} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Row spacing={2}>
          <Column sm={6}>
            <Field label={t('Name')} htmlFor="name" error={errors.name?.message}>
              <Input id="name" autoComplete="off" aria-invalid={!!errors.name} {...form.register('name')} />
            </Field>
          </Column>
          <Column sm={6}>
            <Field label={t('E-mail')} htmlFor="person-email" error={errors.email?.message}>
              <Input id="person-email" type="email" autoComplete="off" aria-invalid={!!errors.email} {...form.register('email')} />
            </Field>
          </Column>
          <Column sm={6}>
            <Controller control={form.control} name="role" render={({ field }) => (
              <Select id="role" label={t('Role')} name={field.name} value={String(field.value)} onChange={field.onChange} onBlur={field.onBlur} inputRef={field.ref}
                options={roles.map((r) => ({ value: r, label: roleLabel(r) }))} />
            )} />
          </Column>
          <Column sm={6}>
            <Field label={t('Phone with WhatsApp (optional)')} htmlFor="person-phone" error={errors.phone?.message}>
              <Input id="person-phone" type="tel" inputMode="tel" autoComplete="off" aria-invalid={!!errors.phone} {...form.register('phone')} />
            </Field>
          </Column>
          <Column>
            <Row spacing={1.5}>
              <Column sm={6}>
                <Controller control={form.control} name="unitId" render={({ field }) => (
                  <Select id="unit" label={t('Unit (optional)')} name={field.name} value={String(field.value)} onChange={field.onChange} onBlur={field.onBlur} inputRef={field.ref}
                    options={[{ value: '', label: t('None') }, ...(units.data ?? []).map((u) => ({ value: u.id, label: unitLabel(u) }))]} />
                )} />
              </Column>
              <Column sm={6}>
                <Controller control={form.control} name="kind" render={({ field }) => (
                  <Select id="kind" label={t('Relation to the unit')} name={field.name} value={String(field.value)} onChange={field.onChange} onBlur={field.onBlur} inputRef={field.ref}
                    options={kinds.map((k) => ({ value: k, label: kindLabel(k) }))} />
                )} />
              </Column>
            </Row>
          </Column>
        </Row>
        {failure && <ErrorNote>{errorMessage(failure)}</ErrorNote>}
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="contained" type="submit" fullWidth={false} disabled={add.isPending || assign.isPending}>{t('Register')}</Button>
          <Button variant="outlined" color="inherit" onClick={onClose}>{t('Cancel')}</Button>
        </Box>
      </Box>
    </Card>
  )
}
