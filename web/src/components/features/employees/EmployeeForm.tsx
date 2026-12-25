import Box from '@mui/material/Box'
import { zodResolver } from '@hookform/resolvers/zod'
import type { ReactElement } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { errorMessage } from '../../../api/client'
import { useRemoveEmployee, useSaveEmployee } from '../../../api/queries'
import { employeeFunctions, type EmployeeDetails, type Unit } from '../../../api/types'
import { employeeFunctionLabel, unitLabel } from '../../../lib/labels'
import { phoneLabel } from '../../../lib/phone'
import { newEmployeeSchema, type NewEmployeeForm } from '../../../lib/schemas'
import { Button } from '../../design-system/button/Button'
import { Card } from '../../design-system/card/Card'
import { Checkbox } from '../../design-system/checkbox/Checkbox'
import { Column } from '../../design-system/column/Column'
import { Confirm } from '../../design-system/confirm/Confirm'
import { Done, useDone } from '../../design-system/done/Done'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'
import { Row } from '../../design-system/row/Row'
import { Select } from '../../design-system/select/Select'

type EmployeeFormProps = {
  employee?: EmployeeDetails
  units: Unit[] | undefined
  onClose: () => void
  onDone: (message: string) => void
}

export function EmployeeForm({ employee, units, onClose, onDone }: EmployeeFormProps): ReactElement {
  const { t } = useTranslation()
  const save = useSaveEmployee(employee?.id)
  const remove = useRemoveEmployee()
  const [notice, setNotice] = useDone()
  const form = useForm<NewEmployeeForm>({
    resolver: zodResolver(newEmployeeSchema),
    defaultValues: {
      name: employee?.name ?? '', email: employee?.email ?? '', jobFunction: employee?.jobFunction,
      phone: employee?.phone ? phoneLabel(employee.phone) : '', unitId: employee?.unitId ?? '',
      showContact: employee?.showContact ?? false,
    },
  })
  const { errors } = form.formState
  const busy = save.isPending || remove.isPending
  const failure = save.error ?? remove.error

  const submit = form.handleSubmit(async ({ name, email, phone, jobFunction, unitId, showContact }) => {
    remove.reset()
    setNotice(null)
    const saved = await save.mutateAsync({ name, email, jobFunction, phone: phone || undefined, unitId: unitId || undefined, showContact }).then(() => true, () => false)
    if (!saved) return
    if (employee) setNotice(t('{{name}} was updated.', { name }))
    else onDone(t('{{name}} was registered.', { name }))
  })

  async function removeEmployee(id: string, name: string) {
    save.reset()
    if (await remove.mutateAsync(id).then(() => true, () => false)) onDone(t('{{name}} was removed.', { name }))
  }

  return (
    <Card>
      <Box component="form" onSubmit={submit} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Row spacing={2}>
          <Column sm={6} lg={4}>
            <Field label={t('Name')} htmlFor="employee-name" error={errors.name?.message}>
              <Input id="employee-name" autoComplete="off" aria-invalid={!!errors.name} {...form.register('name')} />
            </Field>
          </Column>
          <Column sm={6} lg={4}>
            <Field label={t('E-mail')} htmlFor="employee-email" error={errors.email?.message}>
              <Input id="employee-email" type="email" autoComplete="off" aria-invalid={!!errors.email} {...form.register('email')} />
            </Field>
          </Column>
          <Column sm={6} lg={4}>
            <Controller control={form.control} name="jobFunction" render={({ field }) => (
              <Select id="employee-function" label={t('Job function')} name={field.name} value={field.value ?? ''} onChange={field.onChange} onBlur={field.onBlur} inputRef={field.ref}
                required error={!!errors.jobFunction} helperText={errors.jobFunction?.message}
                options={employeeFunctions.map((job) => ({ value: job, label: employeeFunctionLabel(job) }))} />
            )} />
          </Column>
          <Column sm={6} lg={4}>
            <Field label={t('Phone with WhatsApp (optional)')} htmlFor="employee-phone" error={errors.phone?.message}>
              <Input id="employee-phone" type="tel" inputMode="tel" autoComplete="off" aria-invalid={!!errors.phone} {...form.register('phone')} />
            </Field>
          </Column>
          <Column sm={6} lg={4}>
            <Controller control={form.control} name="unitId" render={({ field }) => (
              <Select id="employee-unit" label={t('Unit (optional)')} name={field.name} value={field.value} onChange={field.onChange} onBlur={field.onBlur} inputRef={field.ref}
                options={[{ value: '', label: t('None') }, ...(units ?? []).map((unit) => ({ value: unit.id, label: unitLabel(unit) }))]} />
            )} />
          </Column>
          <Column sm={6} lg={4}>
            <Controller control={form.control} name="showContact" render={({ field }) => (
              <Checkbox label={t('Show contact')} name={field.name} checked={field.value} onChange={(_, checked) => field.onChange(checked)} />
            )} />
          </Column>
        </Row>
        {failure && <ErrorNote>{errorMessage(failure)}</ErrorNote>}
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          <Button variant="contained" type="submit" fullWidth={false} disabled={busy}>{employee ? t('Save') : t('Register')}</Button>
          {notice && <Done>{notice}</Done>}
          <Button variant="outlined" color="inherit" onClick={onClose} disabled={busy}>{employee ? t('Close') : t('Cancel')}</Button>
          {employee && <Confirm label={t('Remove employee')} yes={t('Yes, remove it')} pending={busy}
            onConfirm={() => void removeEmployee(employee.id, employee.name)} />}
        </Box>
      </Box>
    </Card>
  )
}
