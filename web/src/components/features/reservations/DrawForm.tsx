import { type ReactElement, useState } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import { useSaveDraw } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { CommonArea } from '../../../api/types'
import { Button } from '../../design-system/button/Button'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Select } from '../../design-system/select/Select'
import { Input } from '../../design-system/input/Input'
import { muted, actions } from './reservations'

type DrawFormProps = {
  areas: CommonArea[]
  areaId: string
  day: string
}

/** Marks the day chosen as given by a draw, for one area. */
export function DrawForm({ areas, areaId, day }: DrawFormProps): ReactElement {
  const { t } = useTranslation()
  const save = useSaveDraw()
  const [open, setOpen] = useState(false)
  const [area, setArea] = useState(areaId || areas[0]!.id)
  const [title, setTitle] = useState('')
  const [missing, setMissing] = useState(false)

  if (!open) return <Box><Button variant="outlined" color="inherit" onClick={() => setOpen(true)}>{t('Give this day by a draw')}</Button></Box>

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setMissing(title.trim() === '')
    if (title.trim() === '') return
    const saved = await save.mutateAsync({ areaId: area, date: day, title }).catch(() => null)
    if (saved) setOpen(false)
  }

  return (
    <Stack component="form" onSubmit={submit} noValidate sx={{ gap: 1.5, borderRadius: 1.5, border: 1, borderColor: 'divider', p: 1.5 }}>
      <Typography variant="body2" sx={muted}>{t('Who asks for this day waits. When you run the draw, one request is picked and the others are refused.')}</Typography>
      {areas.length > 1 && (
        <Select id="draw-area" label={t('Area of the draw')} value={area} onChange={setArea} options={areas.map((a) => ({ value: a.id, label: a.name }))} />
      )}
      <Field label={t('What the day is')} htmlFor="draw-title" hint={t('Example: the party of the New Year.')} error={missing ? t('Tell what the day is.') : undefined}>
        <Input id="draw-title" maxLength={60} aria-invalid={missing} value={title} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      {save.isError && <ErrorNote>{errorMessage(save.error)}</ErrorNote>}
      <Box sx={actions}>
        <Button variant="contained" type="submit" fullWidth={false} disabled={save.isPending}>{t('Mark the draw')}</Button>
        <Button variant="outlined" color="inherit" onClick={() => setOpen(false)}>{t('Go back')}</Button>
      </Box>
    </Stack>
  )
}
