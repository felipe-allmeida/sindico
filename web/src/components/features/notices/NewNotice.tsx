import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import { useState, type ChangeEvent } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { usePublishNotice } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import { Button } from '../../design-system/button/Button'
import { Column } from '../../design-system/column/Column'
import { Row } from '../../design-system/row/Row'
import { Card } from '../../design-system/card/Card'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'
import { Textarea } from '../../design-system/textarea/Textarea'
import { acceptedFiles } from '../files/FileField'
import { newNoticeSchema, type NewNoticeForm } from '../../../lib/schemas'

/** The most files one notice takes, the same limit the API applies. */
const maxFiles = 5

/** A field of files: its button a rounded outline, then the names of the files chosen. */
const fileInput = {
  display: 'block', width: '100%', typography: 'body2', color: 'text.secondary',
  '&::file-selector-button': {
    font: 'inherit', fontWeight: 600, color: 'text.primary', bgcolor: 'background.paper', cursor: 'pointer',
    mr: 1.5, px: 1.5, py: 0.75, borderRadius: 999, border: 1, borderColor: 'divider',
  },
} as const

type NewNoticeProps = {
  onClose: () => void
}

export function NewNotice({ onClose }: NewNoticeProps): ReactElement {
  const { t } = useTranslation()
  const publish = usePublishNotice()
  const [files, setFiles] = useState<File[]>([])
  const tooMany = files.length > maxFiles
  const form = useForm<NewNoticeForm>({ resolver: zodResolver(newNoticeSchema), defaultValues: { title: '', body: '' } })
  const errors = form.formState.errors

  const submit = form.handleSubmit(async (values) => {
    if (tooMany) return
    const ok = await publish.mutateAsync({ ...values, files }).then(() => true, () => false)
    if (ok) onClose()
  })

  return (
    <Card title={t('Write notice')}>
      <Stack component="form" onSubmit={submit} noValidate sx={{ gap: 2 }}>
        <Row autoColumns={{ minWidth: 360 }} alignItems="flex-start">
          <Column><Stack spacing={2}>
            <Field label={t('Title')} htmlFor="notice-title" error={errors.title?.message}>
              <Input id="notice-title" aria-invalid={!!errors.title} {...form.register('title')} />
            </Field>
            <Field label={t('Notice')} htmlFor="notice-body" error={errors.body?.message}
              hint={t('A notice cannot be edited after it is published.')}>
              <Textarea id="notice-body" rows={5} aria-invalid={!!errors.body} {...form.register('body')} />
            </Field>
          </Stack></Column>
          <Column><Stack spacing={2}>
            <Field label={t('Files (optional)')} htmlFor="notice-files" error={tooMany ? t('A notice takes at most 5 files.') : undefined}
              hint={t('Photos or PDF documents, up to 5. They go with the notice on WhatsApp.')}>
              <Box component="input" id="notice-files" type="file" multiple accept={acceptedFiles}
                onChange={(e: ChangeEvent<HTMLInputElement>) => setFiles([...(e.target.files ?? [])])} sx={fileInput} />
            </Field>
          </Stack></Column>
        </Row>
        {publish.isError && <ErrorNote>{errorMessage(publish.error)}</ErrorNote>}
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="contained" type="submit" fullWidth={false} disabled={publish.isPending}>{t('Publish to the building')}</Button>
          <Button variant="outlined" color="inherit" onClick={onClose}>{t('Cancel')}</Button>
        </Box>
      </Stack>
    </Card>
  )
}
