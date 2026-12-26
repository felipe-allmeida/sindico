import { useState, type ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import Box from '@mui/material/Box'
import type { DesignPlace } from '../../features/design/design'
import { Piece } from '../../features/design/Piece'
import { Button } from '../button/Button'
import { Lightbox } from './Lightbox'

/** A picture drawn here, so the example of the Lightbox asks nothing of the network. */
const sampleDrawing = `data:image/svg+xml,${encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 640 480'><rect width='640' height='480' fill='lightgray'/><rect y='330' width='640' height='150' fill='gray'/><rect x='470' y='170' width='60' height='240' fill='darkgray'/><circle cx='320' cy='250' r='16' fill='steelblue'/><ellipse cx='320' cy='400' rx='120' ry='22' fill='slategray'/></svg>")}`

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'data', order: 60 }

export function Example(): ReactElement {
  const { t } = useTranslation()
  const [enlarged, setEnlarged] = useState(false)
  return (
    <Piece names="Lightbox" use={t('Lightbox enlarges a picture over the screen with one touch and closes with another, with the button or with Esc. It only shows: what asks for a decision stays in the screen, with Confirm.')}>
      <Box><Button variant="outlined" color="inherit" onClick={() => setEnlarged(true)}>{t('Enlarge the picture')}</Button></Box>
      <Lightbox open={enlarged} src={sampleDrawing} alt={t('A drawing of a garage')} closeLabel={t('Close')} onClose={() => setEnlarged(false)} />
    </Piece>
  )
}
