import { Row } from '../../design-system/row/Row'
import { Column } from '../../design-system/column/Column'
import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import { Controller, useFieldArray, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useChangeContract } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { Contract } from '../../../api/types'
import { features } from '../../../app/features'
import { Button } from '../../design-system/button/Button'
import { Checkbox } from '../../design-system/checkbox/Checkbox'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'
import { Select } from '../../design-system/select/Select'
import { contractSchema, type ContractForm } from '../../../lib/schemas'

/** A group of fields without the frame a browser draws around it. */
const fieldset = { m: 0, p: 0, border: 0, minWidth: 0 }

/** The name of a group of fields. */
const legend = { p: 0, fontWeight: 600, color: 'text.secondary' }

/** One commitment the system measures: whether it is in the contract, and its numbers. */
const row = { display: 'flex', flexDirection: 'column', gap: 1, borderBottom: 1, borderColor: 'divider', py: 1.5, '&:last-child': { borderBottom: 0 } }

type ContractEditorProps = {
  contract: Contract
  onClose: () => void
}

/** The box that puts a commitment in the contract, with its name in bold. */

export function ContractEditor({ contract, onClose }: ContractEditorProps): ReactElement {
  const { t } = useTranslation()
  const change = useChangeContract()
  const { custom, updatedAt: _, ...terms } = contract
  const form = useForm<ContractForm>({
    resolver: zodResolver(contractSchema),
    defaultValues: { ...terms, custom: custom.map((c) => ({ id: c.id, text: c.text })) },
  })
  const written = useFieldArray({ control: form.control, name: 'custom', keyName: 'key' })
  const errors = form.formState.errors
  // The box is drawn from the value of the form, which the form also writes into the input itself.
  const toggle = (name: 'responseEnabled' | 'visitsEnabled' | 'receiptsEnabled' | 'quotesEnabled' | 'obligationsEnabled') =>
    ({ name, checked: form.watch(name), onChange: (_: unknown, checked: boolean) => form.setValue(name, checked, { shouldDirty: true }) })

  return (
    <Box component="form" noValidate sx={{ mt: 1.5, display: 'flex', flexDirection: 'column', gap: 2 }}
      onSubmit={form.handleSubmit((values) => change.mutate(values, { onSuccess: onClose }))}>
      <Box component="fieldset" sx={fieldset}>
        <Typography component="legend" variant="body2" sx={legend}>{t('Commitments the system measures')}</Typography>
        <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>{t('Leave checked only what the contract of this building promises.')}</Typography>

        <Box sx={row}>
          <Checkbox {...toggle('responseEnabled')} label={t('Answer every request within a deadline')} />
          <Box sx={{ maxWidth: { sm: 320 } }}>
            <Field label={t('Business hours to answer a request')} htmlFor="contract-hours" error={errors.responseHours?.message}>
              <Input id="contract-hours" type="number" inputMode="numeric" min={1} max={72} {...form.register('responseHours', { valueAsNumber: true })} />
            </Field>
          </Box>
        </Box>

        {features.visits && (
        <Box sx={row}>
          <Checkbox {...toggle('visitsEnabled')} label={t('Visit the building')} />
          <Box sx={{ maxWidth: { sm: 448 } }}>
            <Row spacing={1.5}>
              <Column sm={6}>
                <Field label={t('Number of visits')} htmlFor="contract-visits" error={errors.visitsCount?.message}>
                  <Input id="contract-visits" type="number" inputMode="numeric" min={1} max={31} {...form.register('visitsCount', { valueAsNumber: true })} />
                </Field>
              </Column>
              <Column sm={6}>
                <Controller control={form.control} name="visitsPeriod" render={({ field }) => (
                  <Select id="contract-period" label={t('Visits counted by')} name={field.name} value={String(field.value)} onChange={field.onChange} onBlur={field.onBlur} inputRef={field.ref}
                    options={[{ value: 'Week', label: t('Week') }, { value: 'Month', label: t('Month') }]} />
                )} />
              </Column>
            </Row>
          </Box>
        </Box>
        )}

        {features.accounts && (
          <Box sx={row}>
            <Checkbox {...toggle('receiptsEnabled')} label={t('Show the receipt of every expense')} />
          </Box>
        )}

        {features.procurements && (
          <Box sx={row}>
            <Checkbox {...toggle('quotesEnabled')} label={t('Gather quotes for every hiring')} />
            <Box sx={{ maxWidth: { sm: 320 } }}>
              <Field label={t('Quotes for every hiring')} htmlFor="contract-quotes" error={errors.requiredQuotes?.message}>
                <Input id="contract-quotes" type="number" inputMode="numeric" min={1} max={5} {...form.register('requiredQuotes', { valueAsNumber: true })} />
              </Field>
            </Box>
          </Box>
        )}

        <Box sx={row}>
          <Checkbox {...toggle('obligationsEnabled')} label={t('Keep the obligations of the building up to date')} />
        </Box>
      </Box>

      <Box component="fieldset" sx={[fieldset, { display: 'flex', flexDirection: 'column', gap: 1 }]}>
        <Typography component="legend" variant="body2" sx={legend}>{t('Commitments written by the manager')}</Typography>
        <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>{t('The system cannot measure these. Each month the manager says whether each one was kept.')}</Typography>
        {written.fields.map((field, index) => (
          <Box key={field.key} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Field label={t('Commitment {{number}}', { number: index + 1 })} htmlFor={`contract-custom-${index}`} error={errors.custom?.[index]?.text?.message}>
                <Input id={`contract-custom-${index}`} maxLength={200} {...form.register(`custom.${index}.text`)} />
              </Field>
            </Box>
            <Box sx={{ mt: 3 }}><Button variant="outlined" color="inherit" aria-label={t('Remove commitment {{number}}', { number: index + 1 })} onClick={() => written.remove(index)}>{t('Remove')}</Button></Box>
          </Box>
        ))}
        {written.fields.length < 10 && (
          <div><Button variant="outlined" color="inherit" onClick={() => written.append({ text: '' })}>{t('Add a commitment')}</Button></div>
        )}
      </Box>

      <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('The change applies from now on. Requests already opened keep the deadline they had. Everyone in the building sees the new terms.')}</Typography>
      {change.isError && <ErrorNote>{errorMessage(change.error)}</ErrorNote>}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
        <Button variant="contained" type="submit" fullWidth={false} disabled={change.isPending}>{t('Save contract')}</Button>
        <Button type="button" variant="outlined" color="inherit" onClick={onClose}>{t('Cancel')}</Button>
      </Box>
    </Box>
  )
}
