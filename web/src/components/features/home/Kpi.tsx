import type { ReactElement, ReactNode } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { Link as RouterLink } from 'react-router'
import { Column } from '../../design-system/column/Column'
import { Row } from '../../design-system/row/Row'

type KpiProps = {
  to: string
  label: string
  value: string
  /** The start of the line under the number, in strong letters, such as how it moved. */
  strong?: string
  /** A few words that place the number, such as what it is compared with. */
  context?: string
}

/** One number of the building in a tile that opens its screen, with a line under it that places the number. */
export function Kpi({ to, label, value, strong, context }: KpiProps): ReactElement {
  return (
    <Box component={RouterLink} to={to}
      sx={{ display: 'grid', alignContent: 'start', gap: 0.25, minWidth: 0, height: '100%', boxSizing: 'border-box', borderRadius: 2, border: 1, borderColor: 'divider', bgcolor: 'background.paper', px: 1.75, py: 1.5, color: 'inherit', textDecoration: 'none', '&:hover': { borderColor: 'primary.main' } }}>
      <Typography component="span" variant="caption" sx={{ color: 'text.secondary' }}>{label}</Typography>
      <Typography component="span" variant="heading" sx={{ fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere' }}>{value}</Typography>
      {(strong || context) && (
        <Typography component="span" variant="caption" sx={{ mt: 0.75, pt: 0.75, borderTop: 1, borderColor: 'divider', color: 'text.secondary' }}>
          {strong && <Box component="b" sx={{ fontWeight: 600, color: 'text.primary' }}>{strong}</Box>}
          {strong && context && ' '}
          {context}
        </Typography>
      )}
    </Box>
  )
}

/** The tiles of the numbers of the building: two in a row on a phone, all side by side on a wide screen. */
export function KpiGrid({ children }: { children: ReactNode }): ReactElement {
  return <Row spacing={1.5} autoColumns={{ minWidth: 150 }}>{children}</Row>
}

/** The place of one tile in the grid of the numbers. */
export function KpiCell({ children }: { children: ReactNode }): ReactElement {
  return <Column stretch>{children}</Column>
}
