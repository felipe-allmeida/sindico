import { useState, type FormEvent, type ReactElement } from 'react'
import Box from '@mui/material/Box'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { errorMessage } from '../../../api/client'
import { useAddAreaPhotos, useSaveArea } from '../../../api/queries'
import { bodyOf, draftOf, type AreaDraft } from '../../../lib/areas'
import { Button } from '../../design-system/button/Button'
import { DetailHeader } from '../../design-system/detail-header/DetailHeader'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { Split } from '../../design-system/split/Split'
import { AreaDataCard } from './AreaDataCard'
import { AreaPreview } from './AreaPreview'
import { NewAreaPhotos } from './NewAreaPhotos'

/**
 * The form that adds an area: only the name is asked for, and the photos already enter here.
 * @remarks The area is created first and its photos are sent right after. Then the page of the area opens on the hours,
 * the next thing to tell.
 */
export function NewAreaForm(): ReactElement {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [draft, setDraft] = useState<AreaDraft>(() => draftOf())
  const [files, setFiles] = useState<File[]>([])
  const [missing, setMissing] = useState(false)
  const save = useSaveArea()
  const addPhotos = useAddAreaPhotos()
  const pending = save.isPending || addPhotos.isPending

  async function submit(event: FormEvent) {
    event.preventDefault()
    const nameless = draft.name.trim() === ''
    setMissing(nameless)
    if (nameless) return
    const saved = await save.mutateAsync({ body: bodyOf(draft) }).catch(() => null)
    if (!saved) return
    const sent = files.length === 0 || await addPhotos.mutateAsync({ id: saved.id, files }).then(() => true, () => false)
    navigate(sent ? `/areas/${saved.id}?tab=hours` : `/areas/${saved.id}?photos=failed`)
  }

  return (
    <>
      <DetailHeader back="/areas" backLabel={t('Back to common areas')} title={t('Add area')} />
      <Box component="form" onSubmit={submit} noValidate>
        <Split aside={<AreaPreview draft={draft} />}>
          <AreaDataCard draft={draft} onChange={(values) => setDraft((current) => ({ ...current, ...values }))} missing={missing} />
          <NewAreaPhotos files={files} onChange={setFiles} />
          {save.isError && <ErrorNote>{errorMessage(save.error)}</ErrorNote>}
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            <Button variant="contained" type="submit" fullWidth={false} disabled={pending}>{pending ? t('Sending…') : t('Add')}</Button>
            <Button variant="outlined" color="inherit" to="/areas">{t('Cancel')}</Button>
          </Box>
        </Split>
      </Box>
    </>
  )
}
