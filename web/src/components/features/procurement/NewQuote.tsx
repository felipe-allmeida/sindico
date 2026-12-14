import { Row } from '../../design-system/row/Row'
import { Column } from '../../design-system/column/Column'
import { type ReactElement, useState } from 'react'
import Box from '@mui/material/Box'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { useAddQuote } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import { FileField } from '../files/FileField'
import { Button } from '../../design-system/button/Button'
import { Card } from '../../design-system/card/Card'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Textarea } from '../../design-system/textarea/Textarea'
import { Input } from '../../design-system/input/Input'
import { parseMoney } from '../../../lib/money'
import { newQuoteSchema, type NewQuoteForm } from '../../../lib/schemas'

type NewQuoteProps = {
  id: string
}

export function NewQuote({ id }: NewQuoteProps): ReactElement {
  const { t } = useTranslation()
  const add = useAddQuote(id)
  const [file, setFile] = useState<File | null>(null)
  const [round, setRound] = useState(0)
  const form = useForm<NewQuoteForm>({ resolver: zodResolver(newQuoteSchema), defaultValues: { supplier: '', amount: '', notes: '' } })
  const errors = form.formState.errors

  const submit = form.handleSubmit(async (values) => {
    const ok = await add.mutateAsync({ supplier: values.supplier, amountCents: parseMoney(values.amount)!, notes: values.notes, file })
      .then(() => true, () => false)
    if (!ok) return
    form.reset()
    setFile(null)
    // A file field cannot be emptied by value; a new key gives a fresh one.
    setRound((n) => n + 1)
  })

  return (
    <Card title={t('Add quote')}>
      <Box component="form" onSubmit={submit} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Row spacing={2}>
          <Column sm={8}>
            <Field label={t('Supplier')} htmlFor="quote-supplier" error={errors.supplier?.message}>
              <Input id="quote-supplier" aria-invalid={!!errors.supplier} {...form.register('supplier')} />
            </Field>
          </Column>
          <Column sm={4}>
            <Field label={t('Amount (R$)')} htmlFor="quote-amount" error={errors.amount?.message}>
              <Input id="quote-amount" inputMode="decimal" placeholder="0,00" aria-invalid={!!errors.amount} {...form.register('amount')} />
            </Field>
          </Column>
        </Row>
        <Field label={t('What is included, term and warranty (optional)')} htmlFor="quote-notes" error={errors.notes?.message}>
          <Textarea id="quote-notes" rows={2} aria-invalid={!!errors.notes} {...form.register('notes')} />
        </Field>
        <Field label={t('Quote document (optional)')} htmlFor="quote-file" hint={t('PDF or photo, up to 10 MB.')}>
          <FileField key={round} id="quote-file" onChange={setFile} />
        </Field>
        {add.isError && <ErrorNote>{errorMessage(add.error)}</ErrorNote>}
        <Box><Button variant="contained" type="submit" fullWidth={false} disabled={add.isPending}>{add.isPending ? t('Sending…') : t('Add quote')}</Button></Box>
      </Box>
    </Card>
  )
}
