import { Row } from '../../design-system/row/Row'
import { Column } from '../../design-system/column/Column'
import { type ReactElement, useState } from 'react'
import Box from '@mui/material/Box'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { useRecordEntry } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { EntryCategory } from '../../../api/types'
import { FileField } from '../files/FileField'
import { Button } from '../../design-system/button/Button'
import { Card } from '../../design-system/card/Card'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'
import { Select } from '../../design-system/select/Select'
import { todayISO } from '../../../lib/dates'
import { accountLabel, entryCategoryLabel, expenseCategories, incomeCategories, isExpense } from '../../../lib/labels'
import { parseMoney } from '../../../lib/money'
import { newEntrySchema, type NewEntryForm } from '../../../lib/schemas'

type NewEntryProps = {
  accounts: string[]
  onClose: () => void
}

export function NewEntry({ accounts, onClose }: NewEntryProps): ReactElement | null {
  const { t } = useTranslation()
  const record = useRecordEntry()
  const [receipt, setReceipt] = useState<File | null>(null)
  const form = useForm<NewEntryForm>({
    resolver: zodResolver(newEntrySchema),
    defaultValues: { account: '', date: todayISO(), description: '', category: 'Maintenance', amount: '', supplier: '' },
  })
  const errors = form.formState.errors
  const expense = isExpense(form.watch('category'))

  const submit = form.handleSubmit(async (values) => {
    const ok = await record.mutateAsync({
      account: values.account, date: values.date, description: values.description, category: values.category as EntryCategory,
      amountCents: parseMoney(values.amount)!, supplier: expense ? values.supplier : '', receipt: expense ? receipt : null,
    }).then(() => true, () => false)
    if (ok) onClose()
  })

  return (
    <Card title={t('Add entry')}>
      <Box component="form" onSubmit={submit} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {accounts.length > 0 && (
          <Controller control={form.control} name="account" render={({ field }) => (
            <Select id="entry-account" label={t('Account')} helperText={t('General is what every part of the building shares.')} name={field.name} value={String(field.value)} onChange={field.onChange} onBlur={field.onBlur} inputRef={field.ref}
              options={['', ...accounts].map((option) => ({ value: option, label: accountLabel(option) }))} />
          )} />
        )}
        <Row spacing={2}>
          <Column sm={5}>
            <Controller control={form.control} name="category" render={({ field }) => (
              <Select id="entry-category" label={t('Type')} name={field.name} value={String(field.value)} onChange={field.onChange} onBlur={field.onBlur} inputRef={field.ref}
                options={[
                  ...expenseCategories.map((c) => ({ value: c, label: entryCategoryLabel(c), group: t('Expenses') })),
                  ...incomeCategories.map((c) => ({ value: c, label: entryCategoryLabel(c), group: t('Income') })),
                ]} />
            )} />
          </Column>
          <Column sm={4}>
            <Field label={t('Date')} htmlFor="entry-date" error={errors.date?.message}>
              <Input id="entry-date" type="date" max={todayISO()} aria-invalid={!!errors.date} {...form.register('date')} />
            </Field>
          </Column>
          <Column sm={3}>
            <Field label={t('Amount (R$)')} htmlFor="entry-amount" error={errors.amount?.message}>
              <Input id="entry-amount" inputMode="decimal" placeholder="0,00" aria-invalid={!!errors.amount} {...form.register('amount')} />
            </Field>
          </Column>
        </Row>
        <Field label={t('Description')} htmlFor="entry-description" error={errors.description?.message}>
          <Input id="entry-description" aria-invalid={!!errors.description} {...form.register('description')} />
        </Field>
        {expense && (
          <Row spacing={2}>
            <Column sm={6}>
              <Field label={t('Supplier (optional)')} htmlFor="entry-supplier" error={errors.supplier?.message}>
                <Input id="entry-supplier" aria-invalid={!!errors.supplier} {...form.register('supplier')} />
              </Field>
            </Column>
            <Column sm={6}>
              <Field label={t('Receipt')} htmlFor="entry-receipt" hint={t('PDF or photo, up to 10 MB. It can also be attached later.')}>
                <FileField id="entry-receipt" onChange={setReceipt} />
              </Field>
            </Column>
          </Row>
        )}
        {record.isError && <ErrorNote>{errorMessage(record.error)}</ErrorNote>}
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="contained" type="submit" fullWidth={false} disabled={record.isPending}>{record.isPending ? t('Sending…') : t('Record entry')}</Button>
          <Button variant="outlined" color="inherit" onClick={onClose}>{t('Cancel')}</Button>
        </Box>
      </Box>
    </Card>
  )
}
