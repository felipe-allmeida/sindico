import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import { keyframes } from '@mui/material/styles'
import { useState, type ReactElement } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { download } from '../../../api/client'
import { Lightbox } from '../../design-system/lightbox/Lightbox'

export type ConversationPhotoProps = {
  /** The address of the stored photo in the API. */
  path: string
  /** The name of the file, said to who does not see the photo. */
  name: string
}

const pulse = keyframes`50% { opacity: 0.5; }`

/** The space of a photo in the conversation, kept while it loads so the messages do not move when it arrives. */
const frame = {
  display: 'grid', placeItems: 'center', width: 'min(100%, 320px)', aspectRatio: '4 / 3', overflow: 'hidden', borderRadius: 1, border: 1,
  borderColor: 'divider', bgcolor: 'background.default', typography: 'caption', color: 'text.secondary', textAlign: 'center',
} as const

/**
 * A photo inside the conversation, where it arrived, that one touch enlarges over the screen. It is fetched with the
 * session, like any file of a request, so only who may see the request sees it.
 */
export function ConversationPhoto({ path, name }: ConversationPhotoProps): ReactElement {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const photo = useQuery({
    queryKey: ['photo', path],
    queryFn: async () => URL.createObjectURL(await download(path)),
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
  })

  if (photo.isPending) return <Box role="status" aria-label={t('Loading…')} sx={[frame, { animation: `${pulse} 2s cubic-bezier(0.4, 0, 0.6, 1) infinite` }]} />
  if (photo.isError) return <Box sx={frame}>{t('Photo unavailable')}</Box>
  return (
    <>
      <ButtonBase aria-label={t('Enlarge the photo {{name}}', { name })} onClick={() => setOpen(true)} sx={[frame, { cursor: 'zoom-in', '&:hover, &:focus-visible': { borderColor: 'primary.main' } }]}>
        <Box component="img" src={photo.data} alt="" sx={{ display: 'block', width: 1, height: 1, objectFit: 'cover' }} />
      </ButtonBase>
      <Lightbox open={open} src={photo.data} alt={name} closeLabel={t('Close')} onClose={() => setOpen(false)} />
    </>
  )
}
