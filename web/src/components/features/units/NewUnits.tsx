import { Row } from '../../design-system/row/Row'
import { Column } from '../../design-system/column/Column'
import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { useCreateUnits } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import { Button } from '../../design-system/button/Button'
import { Card } from '../../design-system/card/Card'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'
import { Textarea } from '../../design-system/textarea/Textarea'
import { newUnitsSchema, type NewUnitsForm } from '../../../lib/schemas'
import { parseUnitNumbers } from '../../../lib/units'

type NewUnitsProps = {
  onClose: () => void
  onDone: (notice: string) => void
}

export function NewUnits({ onClose, onDone }: NewUnitsProps): ReactElement {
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
        <Row spacing={2}>
          <Column sm={4}>
            <Field label={t('Block (optional)')} htmlFor="block" error={errors.block?.message} hint={t('Leave empty in a single building.')}>
              <Input id="block" aria-invalid={!!errors.block} {...form.register('block')} />
            </Field>
          </Column>
          <Column sm={8}>
            <Field label={t('Unit numbers')} htmlFor="numbers" error={errors.numbers?.message}
              hint={t('Separate with commas. 101-104 creates 101, 102, 103 and 104.')}>
              <Textarea id="numbers" rows={2} aria-invalid={!!errors.numbers}
                aria-describedby={errors.numbers ? 'numbers-error' : undefined} {...form.register('numbers')} />
            </Field>
          </Column>
        </Row>
        {create.isError && <ErrorNote>{errorMessage(create.error)}</ErrorNote>}
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="contained" type="submit" fullWidth={false} disabled={create.isPending}>{t('Create units')}</Button>
          <Button variant="outlined" color="inherit" onClick={onClose}>{t('Cancel')}</Button>
        </Box>
      </Box>
    </Card>
  )
}
