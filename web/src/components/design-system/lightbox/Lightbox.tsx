import Box from '@mui/material/Box'
import IconButton from '@mui/material/IconButton'
import Modal from '@mui/material/Modal'
import type { ReactElement } from 'react'
import { Icon } from '../icon/Icon'

export type LightboxProps = {
  open: boolean
  /** The address of the picture. */
  src: string
  /** What the picture shows, for who does not see it. */
  alt: string
  /** What the button that closes says to a screen reader. */
  closeLabel: string
  onClose: () => void
}

/**
 * A picture enlarged over the screen, as large as it fits. A touch anywhere, the button in the corner or Esc closes it.
 * It is the one thing that opens over the screen: it shows a picture and asks nothing.
 */
export function Lightbox({ open, src, alt, closeLabel, onClose }: LightboxProps): ReactElement {
  return (
    <Modal open={open} onClose={onClose} aria-label={alt}>
      <Box onClick={onClose} sx={{ position: 'fixed', inset: 0, display: 'grid', placeItems: 'center', p: { xs: 1, md: 4 }, outline: 0 }}>
        <Box component="img" src={src} alt={alt} sx={{ display: 'block', maxWidth: 1, maxHeight: 'calc(100dvh - 32px)', objectFit: 'contain', borderRadius: 1.5 }} />
        <IconButton aria-label={closeLabel} onClick={onClose} sx={{
          position: 'absolute', top: 12, right: 12, width: 44, height: 44, bgcolor: 'background.paper', color: 'text.primary', border: 1, borderColor: 'divider',
          '&:hover': { bgcolor: 'background.default' },
        }}>
          <Icon name="Close" size={20} />
        </IconButton>
      </Box>
    </Modal>
  )
}
