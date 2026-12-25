import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { FileField, acceptedRosters } from '../files/FileField'
import { Button } from '../../design-system/button/Button'
import { Column } from '../../design-system/column/Column'
import { Row } from '../../design-system/row/Row'
import { Card } from '../../design-system/card/Card'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Input } from '../../design-system/input/Input'
import { Loading } from '../../design-system/loading/Loading'
import { rosterTemplate } from '../../../lib/roster'

type ChooseFileProps = {
  pending: boolean
  error: string | null
  onRead: (file: File, part: string) => void
}

export function ChooseFile({ pending, error, onRead }: ChooseFileProps): ReactElement {
  const { t } = useTranslation()
  const [file, setFile] = useState<File | null>(null)
  const [part, setPart] = useState('')
  const [missing, setMissing] = useState(false)

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!file) return setMissing(true)
    onRead(file, part.trim())
  }

  return (
    <Card title={t('The file')}>
      <Box component="form" onSubmit={submit} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Row autoColumns={{ minWidth: 360 }} alignItems="flex-start">
          <Column><Stack spacing={2}>
            <Field label={t('Spreadsheet or PDF')} htmlFor="roster-file" error={missing ? t('Choose the file to import.') : undefined}
              hint={t('Excel (.xlsx), CSV or PDF, up to 10 MB. One line per unit, with the name, the e-mail, the phone and the role of the person when there is one.')}>
              <FileField id="roster-file" accept={acceptedRosters} onChange={(chosen) => { setFile(chosen); setMissing(false) }} />
            </Field>
          </Stack></Column>
          <Column><Stack spacing={2}>
            <Field label={t('Part of the building (optional)')} htmlFor="roster-part"
              hint={t('For the lines that do not say the part: Residencial, Comercial, Estacionamento. Leave empty in a single condo.')}>
              <Input id="roster-part" sx={{ maxWidth: { sm: 280 } }} maxLength={20} value={part} onChange={(e) => setPart(e.target.value)} />
            </Field>
          </Stack></Column>
        </Row>
        {pending && <Loading label={t('Reading the file… A PDF or a spreadsheet out of the usual can take a minute or two.')} />}
        {error && <ErrorNote>{error}</ErrorNote>}
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          <Button variant="contained" type="submit" fullWidth={false} disabled={pending}>{pending ? t('Reading…') : t('Read the file')}</Button>
          <Button variant="outlined" color="inherit" onClick={() => saveText(rosterTemplate(), t('units-and-people-template.csv'))}>{t('Download the template')}</Button>
        </Box>
        <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>{t('No list yet? Download the template, fill one line per unit in Excel and send it here. A list in this format is read without mistakes.')}</Typography>
        <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>{t('The file is not kept. People enter as residents and are known by the e-mail, so importing the same list again duplicates nobody.')}</Typography>
      </Box>
    </Card>
  )
}

/** Hands a text to the browser as a file to keep. */
function saveText(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }))
  const link = Object.assign(document.createElement('a'), { href: url, download: name })
  link.click()
  URL.revokeObjectURL(url)
}
