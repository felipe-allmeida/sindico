import { type ReactElement, useState } from 'react'
import Box from '@mui/material/Box'
import { useTranslation } from 'react-i18next'
import { useAddVisitPhotos } from '../../../api/queries'
import type { Visit } from '../../../api/types'
import { Button } from '../../design-system/button/Button'
import { shrinkPhoto } from '../../../lib/images'
import { innerForm, maxPhotos, actions } from './visits'
import { PhotosField } from './PhotosField'
import { FailedPhotos } from './FailedPhotos'

type PhotosFormProps = {
  visit: Visit
  onClose: () => void
}

export function PhotosForm({ visit, onClose }: PhotosFormProps): ReactElement {
  const { t } = useTranslation()
  const add = useAddVisitPhotos()
  const [photos, setPhotos] = useState<File[]>([])
  const id = `photos-${visit.id}`

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (photos.length === 0) return
    const small = await Promise.all(photos.map(shrinkPhoto))
    const result = await add.mutateAsync({ id: visit.id, photos: small })
    if (result.failedPhotos === 0) onClose()
  }

  return (
    <Box component="form" onSubmit={submit} noValidate sx={[innerForm, { gap: 1.5 }]}>
      <PhotosField id={id} room={maxPhotos - visit.photos.length} onChange={setPhotos} />
      {add.data && add.data.failedPhotos > 0 && <FailedPhotos count={add.data.failedPhotos} />}
      <Box sx={actions}>
        <Button variant="contained" type="submit" fullWidth={false} disabled={add.isPending || photos.length === 0}>{add.isPending ? t('Sending…') : t('Send photos')}</Button>
        <Button variant="outlined" color="inherit" onClick={onClose}>{t('Cancel')}</Button>
      </Box>
    </Box>
  )
}
