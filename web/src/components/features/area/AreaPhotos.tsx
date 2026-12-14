import type { ReactElement, ChangeEvent } from 'react'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import { useAddAreaPhotos, useRemoveAreaPhoto } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import type { CommonArea } from '../../../api/types'
import { Photo, acceptedPhotos } from '../files/Photo'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { visuallyHidden } from '../../../theme/theme'
import { Confirm } from '../../design-system/confirm/Confirm'
import { photoPath, pill, muted } from '../areas/look'

/** How many photos an area takes, as the API enforces. */
const maxPhotos = 6

type AreaPhotosProps = {
  area: CommonArea
  writes: boolean
}

/** The photos of an area, which the assistant sends on WhatsApp, with the means to add and remove them. */
export function AreaPhotos({ area, writes }: AreaPhotosProps): ReactElement | null {
  const { t } = useTranslation()
  const add = useAddAreaPhotos()
  const remove = useRemoveAreaPhoto()
  const photos = area.photos ?? []
  if (photos.length === 0 && !writes) return null

  return (
    <Stack sx={{ gap: 1 }}>
      {photos.length > 0 && (
        <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          {photos.map((photo) => (
            <Box component="li" key={photo.id} sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.5 }}>
              <Photo path={photoPath(area.id, photo.id)} label={t('Photo of {{name}}', { name: area.name })} />
              {writes && (
                <Confirm as="link" label={t('Remove')} name={t('Remove photo {{file}}', { file: photo.fileName })} yes={t('Yes, remove it')}
                  pending={remove.isPending} onConfirm={() => remove.mutate({ id: area.id, photoId: photo.id })} sx={{ maxWidth: 112, justifyContent: 'center' }} />
              )}
            </Box>
          ))}
        </Box>
      )}
      {writes && photos.length < maxPhotos && (
        <Typography component="label" variant="body2" sx={pill}>
          {add.isPending ? t('Sending…') : t('Add photos')}
          <Box component="input" type="file" multiple accept={acceptedPhotos} sx={visuallyHidden} disabled={add.isPending} aria-label={t('Add photos of {{name}}', { name: area.name })}
            onChange={(e: ChangeEvent<HTMLInputElement>) => {
              const files = [...(e.target.files ?? [])]
              e.target.value = ''
              if (files.length > 0) add.mutate({ id: area.id, files })
            }} />
        </Typography>
      )}
      {writes && <Typography variant="caption" component="p" sx={muted}>{t('Up to {{count}} photos. The assistant sends them on WhatsApp to who asks about the area.', { count: maxPhotos })}</Typography>}
      {add.isError && <ErrorNote>{errorMessage(add.error)}</ErrorNote>}
      {remove.isError && <ErrorNote>{errorMessage(remove.error)}</ErrorNote>}
    </Stack>
  )
}
