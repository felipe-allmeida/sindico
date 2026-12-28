import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { zodResolver } from '@hookform/resolvers/zod'
import { type ReactElement } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { errorMessage } from '../../../api/client'
import { useAddMember, useAssignResident, useChangeEmail } from '../../../api/queries'
import type { ResidentKind, UnitPerson } from '../../../api/types'
import { kindLabel, kinds } from '../../../lib/labels'
import { phoneLabel } from '../../../lib/phone'
import { unitPersonChangeSchema, type UnitPersonChangeForm } from '../../../lib/schemas'
import { Button } from '../../design-system/button/Button'
import { Card } from '../../design-system/card/Card'
import { Column } from '../../design-system/column/Column'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'
import { Row } from '../../design-system/row/Row'
import { Select } from '../../design-system/select/Select'

type ChangePersonProps = {
  unitId: string
  person: UnitPerson
  onClose: () => void
  /** Called with what to say once something was saved. */
  onDone: (notice: string) => void
}

/**
 * Corrects a person from the page of a unit: the phone, the e-mail they sign in with and how they relate to the unit.
 * @remarks The name is not changed here: the account belongs to the person and holds in other buildings too. Only
 * what was changed is sent, the phone first, because the person is still found by the e-mail they had.
 */
export function ChangePerson({ unitId, person, onClose, onDone }: ChangePersonProps): ReactElement {
  const { t } = useTranslation()
  const savePhone = useAddMember()
  const saveEmail = useChangeEmail()
  const saveKind = useAssignResident()
  const before = { email: person.email, phone: person.phone ? phoneLabel(person.phone) : '', kind: person.kind as string }
  const form = useForm<UnitPersonChangeForm>({ resolver: zodResolver(unitPersonChangeSchema), defaultValues: before })
  const errors = form.formState.errors
  const busy = savePhone.isPending || saveEmail.isPending || saveKind.isPending
  const failure = savePhone.error ?? saveEmail.error ?? saveKind.error

  const submit = form.handleSubmit(async ({ email, phone, kind }) => {
    for (const step of [savePhone, saveEmail, saveKind]) step.reset()
    const saved = <T,>(work: Promise<T>) => work.then(() => true, () => false)
    if (phone !== before.phone && !(await saved(savePhone.mutateAsync({ name: person.name, email: person.email, role: person.role, phone })))) return
    if (email.toLowerCase() !== before.email.toLowerCase() && !(await saved(saveEmail.mutateAsync({ userId: person.userId, email })))) return
    if (kind !== before.kind && !(await saved(saveKind.mutateAsync({ unitId, userId: person.userId, kind: kind as ResidentKind })))) return
    onDone(t('{{name}} was corrected.', { name: person.name }))
  })

  return (
    <Card title={t('Change {{name}}', { name: person.name })}>
      <Box component="form" onSubmit={submit} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Row spacing={2}>
          <Column sm={6}>
            <Field label={t('Phone with WhatsApp (optional)')} htmlFor="change-phone" error={errors.phone?.message}>
              <Input id="change-phone" type="tel" inputMode="tel" autoComplete="off" aria-invalid={!!errors.phone} {...form.register('phone')} />
            </Field>
          </Column>
          <Column sm={6}>
            <Field label={t('E-mail')} htmlFor="change-email" error={errors.email?.message}>
              <Input id="change-email" type="email" autoComplete="off" aria-invalid={!!errors.email} {...form.register('email')} />
            </Field>
          </Column>
          <Column sm={6}>
            <Controller control={form.control} name="kind" render={({ field }) => (
              <Select id="change-kind" label={t('Relation to the unit')} name={field.name} value={String(field.value)} onChange={field.onChange} onBlur={field.onBlur} inputRef={field.ref}
                options={kinds.map((k) => ({ value: k, label: kindLabel(k) }))} />
            )} />
          </Column>
        </Row>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('The name is not changed here: the account is of the person and holds in other buildings too.')}</Typography>
        {failure && <ErrorNote>{errorMessage(failure)}</ErrorNote>}
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          <Button variant="contained" type="submit" fullWidth={false} disabled={busy}>{t('Save')}</Button>
          <Button variant="outlined" color="inherit" onClick={onClose}>{t('Cancel')}</Button>
        </Box>
      </Box>
    </Card>
  )
}
