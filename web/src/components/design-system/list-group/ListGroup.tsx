import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useId, type ReactElement, type ReactNode } from 'react'
import { List } from '../list/List'

export type ListGroupProps = {
  name: string
  /** How many rows the group holds, beside its name. */
  count?: number
  headingLevel?: 'h2' | 'h3' | 'h4' | 'h5' | 'h6'
  /** The rows of the group, each a `ListRow`. */
  children: ReactNode
}

/** A part of a list under a thin band with its name and how many rows it holds, such as the overdue deadlines. */
export function ListGroup({ name, count, headingLevel = 'h3', children }: ListGroupProps): ReactElement {
  const heading = `list-group-${useId()}`
  return (
    <Box>
      <Typography id={heading} component={headingLevel} variant="caption" sx={{ mx: -1, px: 1, py: 0.5, borderRadius: 0.75, bgcolor: 'background.raised', fontWeight: 600 }}>
        {name}{count !== undefined && ' '}
        {count !== undefined && <Box component="span" sx={{ color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}>{count}</Box>}
      </Typography>
      <List dividers aria-labelledby={heading}>{children}</List>
    </Box>
  )
}
