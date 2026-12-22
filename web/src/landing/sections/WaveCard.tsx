import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { ReactElement, ReactNode } from 'react'
import type { WaveName } from '../wave/shapes'
import { waveBox } from '../wave/styles'
import { Wave } from '../wave/Wave'

/** The grid the wave cards sit on: three columns on a wide screen, two on a tablet and one on a phone. */
export function WaveCards({ children }: { children: ReactNode }): ReactElement {
  return (
    <Box component="ul" role="list" sx={{
      display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(3, minmax(0, 1fr))' },
    }}>
      {children}
    </Box>
  )
}

type WaveCardProps = {
  wave: WaveName
  id?: string
  /** Who the card is for, over its title. */
  label?: string
  title: string
  text?: string
  /** Takes two columns of the grid. */
  wide?: boolean
  children: ReactNode
}

/** A card with a large title and a drawing of the product over a wave of colour. */
export function WaveCard({ wave, id, label, title, text, wide, children }: WaveCardProps): ReactElement {
  return (
    <Box component="li" id={id} sx={{
      // In two columns an odd last card would leave a hole beside it.
      '&:last-of-type:nth-of-type(odd)': { gridColumn: { md: 'span 2', lg: 'auto' } },
      ...waveBox, display: 'flex', flexDirection: 'column', gridColumn: { md: wide ? 'span 2' : 'auto' }, scrollMarginTop: 16,
      bgcolor: 'background.paper', border: 1, borderColor: 'divider', borderRadius: 2, transition: 'border-color 150ms', '&:hover': { borderColor: 'primary.main' },
    }}>
      <Wave name={wave} top="24%" />
      <Box sx={{ pt: { xs: 3, md: 3.75 }, px: { xs: 2.75, md: 3.75 } }}>
        {label && (
          <Typography variant="body2" component="p" sx={{ width: 'fit-content', mb: 1.5, px: 1.25, py: 0.25, borderRadius: 0.75, bgcolor: 'primary.soft', color: 'primary.dark', fontWeight: 600 }}>{label}</Typography>
        )}
        <Typography variant="headline" component="h3" sx={{ fontWeight: 400, maxWidth: '20em' }}>{title}</Typography>
        {text && <Typography color="text.secondary" sx={{ mt: 1, maxWidth: '60ch' }}>{text}</Typography>}
      </Box>
      <Box sx={{ flex: 1, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', alignItems: 'end', pt: 3.5, px: { xs: 2, md: 3.75 }, pb: { xs: 2.5, md: 4.25 } }}>{children}</Box>
    </Box>
  )
}
