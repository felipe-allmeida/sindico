import Box from '@mui/material/Box'
import type { ReactElement } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { useDeleteUnit, useEditUnit } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { BlockWord } from '../../../api/types'
import { Button } from '../../design-system/button/Button'
import { Card } from '../../design-system/card/Card'
import { Column } from '../../design-system/column/Column'
import { Confirm } from '../../design-system/confirm/Confirm'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'
import { Row } from '../../design-system/row/Row'
import { Select } from '../../design-system/select/Select'
import { partLabel, unitLabel } from '../../../lib/labels'
import { editUnitSchema, type EditUnitForm } from '../../../lib/schemas'

type EditUnitProps = {
  unit: { id: string; part: string; block: string; number: string }
  /** The condos of the building; the unit changes condo only among them, and a building with one does not ask. */
  parts: readonly string[]
  blockWord: BlockWord
  /** False while someone is linked to the unit: it is not deleted with people in it. */
  canDelete: boolean
  onClose: () => void
  /** Called with what to say once the unit is saved or deleted, and whether it was deleted. */
  onDone: (notice: string, deleted: boolean) => void
}

/** Corrects the condo, the tower and the number of a unit, or deletes it when nobody is in it and nothing was recorded for it. */
export function EditUnit({ unit, parts, blockWord, canDelete, onClose, onDone }: EditUnitProps): ReactElement {
  const { t } = useTranslation()
  const edit = useEditUnit()
  const remove = useDeleteUnit()
  const label = unitLabel(unit)
  const form = useForm<EditUnitForm>({
    resolver: zodResolver(editUnitSchema),
    defaultValues: { part: unit.part, block: unit.block, number: unit.number },
  })
  const errors = form.formState.errors
  const failure = edit.error ?? remove.error

  const submit = form.handleSubmit(async (values) => {
    const saved = await edit.mutateAsync({ unitId: unit.id, ...values }).then(() => true, () => false)
    if (saved) onDone(t('Unit {{unit}} was corrected.', { unit: unitLabel(values) }), false)
  })

  async function destroy() {
    edit.reset()
    const deleted = await remove.mutateAsync(unit.id).then(() => true, () => false)
    if (deleted) onDone(t('Unit {{unit}} was deleted.', { unit: label }), true)
  }

  return (
    <Card title={t('Correct unit {{unit}}', { unit: label })}>
      <Box component="form" onSubmit={submit} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Row spacing={2}>
          {parts.length > 1 && (
            <Column sm={4}>
              <Controller control={form.control} name="part" render={({ field }) => (
                <Select id={`part-${unit.id}`} label={t('Condo')} value={field.value} onChange={field.onChange} onBlur={field.onBlur}
                  options={parts.map((part) => ({ value: part, label: partLabel(part) }))} />
              )} />
            </Column>
          )}
          <Column sm={4}>
            <Field label={blockWord === 'Tower' ? t('Tower (optional)') : t('Block (optional)')} htmlFor={`block-${unit.id}`} error={errors.block?.message}>
              <Input id={`block-${unit.id}`} aria-invalid={!!errors.block} {...form.register('block')} />
            </Field>
          </Column>
          <Column sm={4}>
            <Field label={t('Number')} htmlFor={`number-${unit.id}`} error={errors.number?.message}>
              <Input id={`number-${unit.id}`} autoFocus aria-invalid={!!errors.number} {...form.register('number')} />
            </Field>
          </Column>
        </Row>
        {failure && <ErrorNote>{errorMessage(failure)}</ErrorNote>}
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button variant="contained" type="submit" fullWidth={false} disabled={edit.isPending || remove.isPending}>{t('Save')}</Button>
            <Button variant="outlined" color="inherit" onClick={onClose}>{t('Cancel')}</Button>
          </Box>
          {canDelete && <Confirm label={t('Delete unit')} name={t('Delete unit {{unit}}', { unit: label })}
            question={t('A unit with requests, reservations, votes or payments is not deleted.')}
            yes={t('Yes, delete')} pending={remove.isPending} onConfirm={() => void destroy()} />}
        </Box>
      </Box>
    </Card>
  )
}
