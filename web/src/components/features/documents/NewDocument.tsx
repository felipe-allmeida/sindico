import { Row } from '../../design-system/row/Row'
import { Column } from '../../design-system/column/Column'
import { type ReactElement, useState } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { useUploadDocument } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { DocumentCategory } from '../../../api/types'
import { FileField } from '../files/FileField'
import { Button } from '../../design-system/button/Button'
import { Card } from '../../design-system/card/Card'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'
import { Select } from '../../design-system/select/Select'
import { Checkbox } from '../../design-system/checkbox/Checkbox'
import { documentCategories, documentCategoryLabel } from '../../../lib/labels'
import { newDocumentSchema, type NewDocumentForm } from '../../../lib/schemas'

type NewDocumentProps = {
  onClose: () => void
}

export function NewDocument({ onClose }: NewDocumentProps): ReactElement {
  const { t } = useTranslation()
  const upload = useUploadDocument()
  const [file, setFile] = useState<File | null>(null)
  const [missing, setMissing] = useState(false)
  const [useInAnswers, setUseInAnswers] = useState(true)
  const form = useForm<NewDocumentForm>({ resolver: zodResolver(newDocumentSchema), defaultValues: { title: '', category: 'Minutes' } })
  const errors = form.formState.errors

  const send = form.handleSubmit(async (values) => {
    if (!file) return
    const ok = await upload.mutateAsync({ file, title: values.title, category: values.category as DocumentCategory, useInAnswers }).then(() => true, () => false)
    if (ok) onClose()
  })

  function submit(event: React.FormEvent) {
    setMissing(!file)
    void send(event)
  }

  return (
    <Card title={t('Add document')}>
      <Stack component="form" onSubmit={submit} noValidate sx={{ gap: 2 }}>
        <Row autoColumns={{ minWidth: 360 }} alignItems="flex-start">
          <Column><Stack spacing={2}>
            <Row spacing={2}>
              <Column sm={7}>
                <Field label={t('Title')} htmlFor="document-title" error={errors.title?.message}>
                  <Input id="document-title" aria-invalid={!!errors.title} {...form.register('title')} />
                </Field>
              </Column>
              <Column sm={5}>
                <Controller control={form.control} name="category" render={({ field }) => (
                  <Select id="document-category" label={t('Category')} name={field.name} value={String(field.value)} onChange={field.onChange} onBlur={field.onBlur} inputRef={field.ref}
                    options={documentCategories.map((c) => ({ value: c, label: documentCategoryLabel(c) }))} />
                )} />
              </Column>
            </Row>
            <Field label={t('File')} htmlFor="document-file" error={missing ? t('Choose a file.') : undefined} hint={t('PDF or photo, up to 60 MB.')}>
              <FileField id="document-file" onChange={(chosen) => { setFile(chosen); setMissing(false) }} />
            </Field>
          </Stack></Column>
          <Column><Stack spacing={2}>
            <Stack sx={{ gap: 0.5 }}>
              <Checkbox label={t('The WhatsApp assistant may answer residents from this document')} checked={useInAnswers} onChange={(_, checked) => setUseInAnswers(checked)} />
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('The text is read once, by artificial intelligence, including scanned pages. Leave it off for documents with personal data.')}</Typography>
            </Stack>
          </Stack></Column>
        </Row>
        {upload.isError && <ErrorNote>{errorMessage(upload.error)}</ErrorNote>}
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="contained" type="submit" fullWidth={false} disabled={upload.isPending}>{upload.isPending ? t('Sending…') : t('Add document')}</Button>
          <Button variant="outlined" color="inherit" onClick={onClose}>{t('Cancel')}</Button>
        </Box>
      </Stack>
    </Card>
  )
}
