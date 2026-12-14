import Box from '@mui/material/Box'
import { keyframes } from '@mui/material/styles'
import type { ReactElement } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { download } from '../../../api/client'

/** The image types the API accepts as a photo of a visit. */
export const acceptedPhotos = 'image/jpeg,image/png,image/webp'

export type PhotoProps = {
  /** The address of the stored photo in the API. */
  path: string
  label: string
}

/** The frame of a thumbnail fading in and out while the photo is on its way. */
const pulse = keyframes`50% { opacity: 0.5; }`

/** The square a thumbnail sits in, also when there is no photo to show. */
const frame = {
  display: 'grid', width: 96, height: 96, flex: 'none', placeItems: 'center', overflow: 'hidden', borderRadius: 1, border: 1,
  borderColor: 'divider', bgcolor: 'background.default', textAlign: 'center', typography: 'caption', color: 'text.secondary',
} as const

/** A stored photo as a thumbnail that opens the photo in a new tab. It is fetched with the session, like any file. */
export function Photo({ path, label }: PhotoProps): ReactElement {
  const { t } = useTranslation()
  const photo = useQuery({
    queryKey: ['photo', path],
    queryFn: async () => URL.createObjectURL(await download(path)),
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
  })

  if (photo.isPending) return <Box component="span" aria-label={t('Loading…')} sx={[frame, { animation: `${pulse} 2s cubic-bezier(0.4, 0, 0.6, 1) infinite` }]} />
  if (photo.isError) return <Box component="span" sx={frame}>{t('Photo unavailable')}</Box>
  return (
    <Box component="a" href={photo.data} target="_blank" rel="noopener" sx={[frame, { '&:hover': { borderColor: 'primary.main' } }]}>
      <Box component="img" src={photo.data} alt={label} sx={{ display: 'block', width: 1, height: 1, objectFit: 'cover' }} />
    </Box>
  )
}
