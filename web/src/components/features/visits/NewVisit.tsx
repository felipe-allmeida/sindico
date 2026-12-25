import { type ReactElement, useState } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { useRecordVisit } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import { Button } from '../../design-system/button/Button'
import { Column } from '../../design-system/column/Column'
import { Row } from '../../design-system/row/Row'
import { Card } from '../../design-system/card/Card'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'
import { Textarea } from '../../design-system/textarea/Textarea'
import { todayISO } from '../../../lib/dates'
import { shrinkPhoto } from '../../../lib/images'
import { newVisitSchema, type NewVisitForm } from '../../../lib/schemas'
import { FailedPhotos } from './FailedPhotos'
import { PhotosField } from './PhotosField'
import { maxPhotos, actions } from './visits'

type NewVisitProps = {
  onClose: () => void
}

export function NewVisit({ onClose }: NewVisitProps): ReactElement {
  const { t } = useTranslation()
  const record = useRecordVisit()
  const [photos, setPhotos] = useState<File[]>([])
  const form = useForm<NewVisitForm>({ resolver: zodResolver(newVisitSchema), defaultValues: { date: todayISO(), notes: '' } })
  const errors = form.formState.errors
  const failed = record.data?.failedPhotos ?? 0

  const submit = form.handleSubmit(async ({ date, notes }) => {
    const small = await Promise.all(photos.map(shrinkPhoto))
    const result = await record.mutateAsync({ date, notes, photos: small }).catch(() => null)
    if (result?.failedPhotos === 0) onClose()
  })

  // The visit is already recorded when only photos failed: the form gives way to the warning.
  if (failed > 0) {
    return (
      <Card title={t('Visit recorded')}>
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 1.5 }}>
          <FailedPhotos count={failed} />
          <Button variant="outlined" color="inherit" onClick={onClose}>{t('Close')}</Button>
        </Box>
      </Card>
    )
  }

  return (
    <Card title={t('Record visit')}>
      <Box component="form" onSubmit={submit} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Row autoColumns={{ minWidth: 360 }} alignItems="flex-start">
          <Column><Stack spacing={2}>
            <Box sx={{ maxWidth: 200 }}>
              <Field label={t('Day of the visit')} htmlFor="visit-date" error={errors.date?.message}>
                <Input id="visit-date" type="date" max={todayISO()} aria-invalid={!!errors.date} {...form.register('date')} />
              </Field>
            </Box>
            <Field label={t('What was seen')} htmlFor="visit-notes" error={errors.notes?.message}
              hint={t('The whole building reads this. A visit cannot be edited afterwards, only cancelled.')}>
              <Textarea id="visit-notes" rows={5} aria-invalid={!!errors.notes} {...form.register('notes')} />
            </Field>
          </Stack></Column>
          <Column><Stack spacing={2}>
            <PhotosField id="visit-photos" room={maxPhotos} onChange={setPhotos} />
          </Stack></Column>
        </Row>
        {record.isError && <ErrorNote>{errorMessage(record.error)}</ErrorNote>}
        <Box sx={actions}>
          <Button variant="contained" type="submit" fullWidth={false} disabled={record.isPending}>{record.isPending ? t('Sending…') : t('Save visit')}</Button>
          <Button variant="outlined" color="inherit" onClick={onClose}>{t('Cancel')}</Button>
        </Box>
      </Box>
    </Card>
  )
}
