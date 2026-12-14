import { type ReactElement, useState } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import { useTranslation } from 'react-i18next'
import { useSaveInfo } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { BuildingInfo } from '../../../api/types'
import { Button } from '../../design-system/button/Button'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Field } from '../../design-system/field/Field'
import { Textarea } from '../../design-system/textarea/Textarea'
import { Input } from '../../design-system/input/Input'

type OwnFormProps = {
  item?: BuildingInfo
  onClose?: () => void
}

export function OwnForm({ item, onClose }: OwnFormProps): ReactElement {
  const { t } = useTranslation()
  const save = useSaveInfo()
  const [title, setTitle] = useState(item?.title ?? '')
  const [text, setText] = useState(item?.text ?? '')
  const [missing, setMissing] = useState(false)
  const id = item?.id ?? 'new'

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    const incomplete = title.trim() === '' || text.trim() === ''
    setMissing(incomplete)
    if (incomplete) return
    const ok = await save.mutateAsync({ id: item?.id, title, text }).then(() => true, () => false)
    if (!ok) return
    if (!item) { setTitle(''); setText('') }
    onClose?.()
  }

  return (
    <Stack component="form" onSubmit={submit} noValidate sx={{ gap: 1.5 }}>
      <Field label={item ? t('Title') : t('New information')} htmlFor={`own-title-${id}`} error={missing ? t('Enter the title and the information.') : undefined}>
        <Input id={`own-title-${id}`} maxLength={120} placeholder={t('Locksmith nearby')} value={title} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <Field label={t('What to tell')} htmlFor={`own-text-${id}`}>
        <Textarea id={`own-text-${id}`} rows={2} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} />
      </Field>
      {save.isError && <ErrorNote>{errorMessage(save.error)}</ErrorNote>}
      <Box sx={{ display: 'flex', gap: 1 }}>
        <Button variant="contained" type="submit" fullWidth={false} disabled={save.isPending}>{item ? t('Save') : t('Add information')}</Button>
        {onClose && <Button variant="outlined" color="inherit" onClick={onClose}>{t('Cancel')}</Button>}
      </Box>
    </Stack>
  )
}
