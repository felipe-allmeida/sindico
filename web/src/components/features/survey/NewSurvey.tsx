import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { useOpenSurvey } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import { Button } from '../../design-system/button/Button'
import { Card } from '../../design-system/card/Card'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'
import { newSurveySchema, type NewSurveyForm } from '../../../lib/schemas'

type NewSurveyProps = {
  onClose: () => void
}

export function NewSurvey({ onClose }: NewSurveyProps): ReactElement {
  const { t } = useTranslation()
  const open = useOpenSurvey()
  const form = useForm<NewSurveyForm>({ resolver: zodResolver(newSurveySchema), defaultValues: { title: '' } })
  const error = form.formState.errors.title?.message

  const submit = form.handleSubmit(async (values) => {
    const ok = await open.mutateAsync(values).then(() => true, () => false)
    if (ok) onClose()
  })

  return (
    <Card title={t('Open survey')}>
      <Box component="form" onSubmit={submit} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Field label={t('Title')} htmlFor="survey-title" error={error}
          hint={t('For example: December survey. The question is always the same: how satisfied the person is, from 1 to 5.')}>
          <Input id="survey-title" aria-invalid={!!error} {...form.register('title')} />
        </Field>
        {open.isError && <ErrorNote>{errorMessage(open.error)}</ErrorNote>}
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant="contained" type="submit" fullWidth={false} disabled={open.isPending}>{t('Open to the building')}</Button>
          <Button variant="outlined" color="inherit" onClick={onClose}>{t('Cancel')}</Button>
        </Box>
      </Box>
    </Card>
  )
}
