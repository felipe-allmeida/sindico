import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import MuiLink from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import { Link as RouterLink } from 'react-router'
import { Icon } from '../../design-system/icon/Icon'
import { toneColor, type Tone } from '../../design-system/status-tag/StatusTag'

type ActionRowProps = {
  to: string
  title: string
  /** What it is and how it stands, after a dot in the colour of its state. */
  detail: string
  tone: Tone
  /** Lets the title run to a second line instead of being cut. */
  wrap?: boolean
}

/** A line of a list on the home screen that opens where the thing is handled, lit on hover. */
export function ActionRow({ to, title, detail, tone, wrap = false }: ActionRowProps): ReactElement {
  return (
    <MuiLink component={RouterLink} to={to} underline="none"
      sx={{ mx: -1, px: 1, py: 0.5, display: 'flex', alignItems: 'center', gap: 1.5, borderRadius: 1, color: 'text.primary', '&:hover': { bgcolor: 'primary.soft' } }}>
      <Box component="span" sx={{ flex: 1, minWidth: 0 }}>
        <Typography component="span" noWrap={!wrap} sx={{ display: 'block', fontWeight: 600, overflowWrap: 'anywhere' }}>{title}</Typography>
        <Typography component="span" variant="caption" sx={{ display: 'flex', alignItems: 'baseline', gap: 0.75, color: 'text.secondary' }}>
          <Box component="span" aria-hidden sx={{ width: 8, height: 8, flex: 'none', borderRadius: '50%', bgcolor: toneColor[tone] ?? 'text.secondary' }} />
          <span>{detail}</span>
        </Typography>
      </Box>
      <Box component="span" sx={{ display: 'flex', color: 'text.secondary' }}><Icon name="Chevron" size={18} /></Box>
    </MuiLink>
  )
}
