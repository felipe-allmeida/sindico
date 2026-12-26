import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { code, type DesignPlace } from '../../../components/features/design/design'
import { Piece } from '../../../components/features/design/Piece'
import { phoneCorner } from '../../../theme/theme'

const corners = [['tag', 0.75], ['field', 1], ['box', 1.5], ['card', 2], ['full', 999], ['phone', phoneCorner]] as const

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'foundations', order: 40 }

export function Example(): ReactElement {
  const { t } = useTranslation()
  const cornerUse = {
    tag: t('Tags and small marks.'),
    field: t('Fields and notes of error.'),
    box: t('A box inside a card.'),
    card: t('Cards.'),
    full: t('Buttons, status and avatars.'),
    phone: t('A phone drawn on a public page.'),
  }
  return (
    <Piece names={t('Corners')} use={t('Corners have the name of what they round. The bigger the piece, the rounder its corner.')}>
      <Stack component="ul" spacing={1.5} sx={{ listStyle: 'none', m: 0, p: 0 }}>
        {corners.map(([corner, radius]) => (
          <Box component="li" key={corner} sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box component="span" sx={{ height: 48, width: 80, flex: 'none', border: 2, borderColor: 'primary.main', bgcolor: 'primary.soft', borderRadius: radius }} />
            <Stack component="span" sx={{ minWidth: 0 }}>
              <Box component="code" sx={code}>borderRadius {radius} · {corner}</Box>
              <Typography component="span" variant="body2" sx={{ color: 'text.secondary' }}>{cornerUse[corner]}</Typography>
            </Stack>
          </Box>
        ))}
      </Stack>
    </Piece>
  )
}
