import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { ReactNode } from 'react'
import { ListItem } from '../../design-system/list-item/ListItem'
import { code } from './design'

type FactProps = {
  name: string
  children: ReactNode
}

/** A fact of the system on one line: its name in code, and what it is for. */
export function Fact({ name, children }: FactProps): ReactElement {
  return (
    <ListItem><Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 2, rowGap: 0.5 }}>
      <Box component="code" sx={{ ...code, width: 176, flex: 'none' }}>{name}</Box>
      <Typography component="span" variant="body2" sx={{ minWidth: 0, flex: '1 1 224px', color: 'text.secondary' }}>{children}</Typography>
    </Box></ListItem>
  )
}
