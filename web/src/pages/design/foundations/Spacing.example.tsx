import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { code, type DesignPlace } from '../../../components/features/design/design'
import { Piece } from '../../../components/features/design/Piece'

const steps = [0.5, 1, 1.5, 2, 2.5, 4] as const

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'foundations', order: 30 }

export function Example(): ReactElement {
  const { t } = useTranslation()
  const spaces = {
    0.5: t('Inside a small piece: an icon and its word, a tag.'),
    1: t('Between a label and its field, and between buttons side by side.'),
    1.5: t('Between cards, and above and below each item of a list.'),
    2: t('Between the fields of a form.'),
    2.5: t('Inside a card, and between the blocks of a screen.'),
    4: t('The margin of the screen on a wide display.'),
  }
  return (
    <Piece names={t('Spacing')} use={t('Spaces go in steps of 4 pixels, and six steps do nearly everything. A screen never writes a space in pixels.')}>
      <Stack component="ul" spacing={1.5} sx={{ listStyle: 'none', m: 0, p: 0 }}>
        {steps.map((step) => (
          <Box component="li" key={step} sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box component="code" sx={{ ...code, width: 80, flex: 'none' }}>{step} · {step * 8}px</Box>
            <Box component="span" sx={{ height: 16, flex: 'none', borderRadius: 0.75, bgcolor: 'primary.main', width: step * 8 }} />
            <Typography component="span" variant="body2" sx={{ minWidth: 0, flex: 1, color: 'text.secondary' }}>{spaces[step]}</Typography>
          </Box>
        ))}
      </Stack>
    </Piece>
  )
}
