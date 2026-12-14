import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { Link as RouterLink } from 'react-router'
import type { Change } from './home'

/** The colour of a change: green better, red worse, and the colour of the text when it is not judged. */
const changeColor = { good: 'success.main', bad: 'error.main', wait: 'warning.dark', off: 'text.secondary' } as const

type KpiProps = {
  to: string
  label: string
  value: string
  /** How it moved since the month before, when both months have the number. */
  change?: Change
  /** A few words that place the number, such as how many of them are late. */
  context?: string
}

/** One number of the building in a tile that opens its screen, with how it moved since the month before. */
export function Kpi({ to, label, value, change, context }: KpiProps): ReactElement {
  return (
    <Box component={RouterLink} to={to}
      sx={{ display: 'grid', gap: 0.25, minWidth: 0, height: '100%', boxSizing: 'border-box', borderRadius: 2, border: 1, borderColor: 'divider', bgcolor: 'background.paper', px: 1.75, py: 1.5, color: 'inherit', textDecoration: 'none', '&:hover': { borderColor: 'primary.main' } }}>
      <Typography component="span" variant="caption" sx={{ color: 'text.secondary' }}>{label}</Typography>
      <Typography component="span" variant="heading" noWrap sx={{ fontVariantNumeric: 'tabular-nums' }}>{value}</Typography>
      <Typography component="span" variant="caption" noWrap sx={{ color: 'text.secondary' }}>
        {change && <Box component="b" sx={{ mr: 0.75, fontWeight: 600, color: changeColor[change.tone] }}>{change.text}</Box>}
        {context}
      </Typography>
    </Box>
  )
}
