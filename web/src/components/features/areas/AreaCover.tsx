import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Typography from '@mui/material/Typography'
import { alpha, type Theme } from '@mui/material/styles'
import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { download } from '../../../api/client'
import type { CommonArea } from '../../../api/types'
import { photoPath } from './look'

/** How long each photo of an area stays on its card before the next one, in milliseconds. */
const photoTurn = 4000

type AreaCoverProps = {
  area: CommonArea
  /** Shows only the cover, the first photo, with nothing to press: for a card that is itself a link. */
  still?: boolean
  /** Draws the cover as the small square at the start of a row instead of the top of a card. */
  small?: boolean
}

/** The top of a card: the photos of the area taking turns, or a note when it has none. */
export function AreaCover({ area, still = false, small = false }: AreaCoverProps): ReactElement {
  const { t } = useTranslation()
  const photos = area.photos ?? []
  const [turn, setTurn] = useState(0)
  const [held, setHeld] = useState(false)
  const shown = photos.length === 0 ? null : photos[turn % photos.length]

  useEffect(() => {
    if (photos.length < 2 || held || still) return
    const timer = setInterval(() => setTurn((n) => n + 1), photoTurn)
    return () => clearInterval(timer)
  }, [photos.length, held, still])

  // The same address the thumbnails use, so a photo is fetched once.
  const path = shown ? photoPath(area.id, shown.id) : ''
  const photo = useQuery({
    queryKey: ['photo', path],
    queryFn: async () => URL.createObjectURL(await download(path)),
    enabled: shown !== null,
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
  })

  return (
    <Box sx={small ? smallCover : { position: 'relative', aspectRatio: '16 / 10', bgcolor: 'background.default' }} onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)}>
      {shown === null && <Typography variant="body2" sx={coverNote}>{t('No photo yet')}</Typography>}
      {shown !== null && photo.isError && <Typography variant="body2" sx={coverNote}>{t('Photo unavailable')}</Typography>}
      {shown !== null && photo.data && still && (
        <Box component="img" src={photo.data} alt={t('Photo of {{name}}', { name: area.name })} sx={{ display: 'block', height: '100%', width: '100%', objectFit: 'cover' }} />
      )}
      {shown !== null && photo.data && !still && (
        <Box component="a" href={photo.data} target="_blank" rel="noopener" sx={{ display: 'block', height: '100%' }}>
          <Box component="img" src={photo.data} alt={t('Photo of {{name}}', { name: area.name })} sx={{ display: 'block', height: '100%', width: '100%', objectFit: 'cover' }} />
        </Box>
      )}
      {photos.length > 1 && !still && (
        <Box sx={{ position: 'absolute', left: 0, right: 0, bottom: 8, display: 'flex', justifyContent: 'center', gap: 0.75 }}>
          {photos.map((p, i) => (
            <ButtonBase key={p.id} type="button" onClick={() => setTurn(i)} aria-current={i === turn % photos.length}
              aria-label={t('Photo {{number}} of {{total}}', { number: i + 1, total: photos.length })}
              sx={(theme: Theme) => ({
                width: 10, height: 10, borderRadius: 999, border: 1, borderColor: alpha(theme.palette.common.white, 0.8),
                bgcolor: i === turn % photos.length ? 'common.white' : alpha(theme.palette.common.black, 0.4),
              })} />
          ))}
        </Box>
      )}
    </Box>
  )
}

/** The cover as a small square with round corners, at the start of a row on a phone. */
const smallCover = { position: 'relative', flex: 'none', width: 84, height: 72, overflow: 'hidden', borderRadius: 1.5, bgcolor: 'background.default' } as const

/** What the top of a card says in the place of a photo, in its middle. */
const coverNote = { display: 'grid', height: '100%', placeItems: 'center', textAlign: 'center', color: 'text.secondary' } as const
