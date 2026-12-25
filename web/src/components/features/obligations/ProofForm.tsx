import { useState, type FormEvent, type ReactElement } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import { useTranslation } from 'react-i18next'
import { useAttachProof } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { Completion, Obligation } from '../../../api/types'
import { Button } from '../../design-system/button/Button'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { FileField } from '../files/FileField'
import { fullDate } from '../../../lib/dates'

type ProofFormProps = {
  obligation: Obligation
  /** The record left without its report. */
  record: Completion
  /** Leaves the form without saving, where a button opened it. */
  onCancel?: () => void
}

/**
 * Gives a record left without proof its report: the file is saved as a document of the building and becomes the proof
 * of that record. Nothing else of the record changes.
 */
export function ProofForm({ obligation, record, onCancel }: ProofFormProps): ReactElement {
  const { t } = useTranslation()
  const attach = useAttachProof()
  const [file, setFile] = useState<File | null>(null)
  const [missing, setMissing] = useState(false)
  const id = `proof-${record.id}`

  function submit(event: FormEvent) {
    event.preventDefault()
    setMissing(!file)
    if (file) attach.mutate({ id: obligation.id, completionId: record.id, file, title: `${obligation.title} (${fullDate(record.doneOn)})`.slice(0, 120) })
  }

  return (
    <Stack component="form" onSubmit={submit} noValidate aria-label={t('Proof of the record of {{date}}', { date: fullDate(record.doneOn) })} sx={{ gap: 1, width: 1 }}>
      <Field label={t('Report of {{date}}', { date: fullDate(record.doneOn) })} htmlFor={id} error={missing && !file ? t('Choose a file.') : undefined}
        hint={t('PDF or photo, up to 10 MB. It is also saved in Documents, under permits and reports.')}>
        <FileField id={id} onChange={setFile} />
      </Field>
      {attach.isError && <ErrorNote>{errorMessage(attach.error)}</ErrorNote>}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
        <Button variant="contained" type="submit" fullWidth={false} disabled={attach.isPending}>{attach.isPending ? t('Sending…') : t('Save the report')}</Button>
        {onCancel && <Button variant="outlined" color="inherit" onClick={onCancel}>{t('Cancel')}</Button>}
      </Box>
    </Stack>
  )
}
