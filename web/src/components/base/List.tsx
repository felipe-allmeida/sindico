import Box from '@mui/material/Box'
import type { SxProps, Theme } from '@mui/material/styles'
import type { ReactElement, ReactNode } from 'react'

export type ListProps = {
  children: ReactNode
  sx?: SxProps<Theme>
}
export type ListItemProps = ListProps

/** Things one under the other, with a line between them. */
export function List({ children, sx }: ListProps): ReactElement {
  return (
    <Box component="ul" sx={[{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', '& > li + li': { borderTop: 1, borderColor: 'divider' } }, ...(Array.isArray(sx) ? sx : [sx])]}>
      {children}
    </Box>
  )
}

export function ListItem({ children, sx }: ListItemProps): ReactElement {
  return <Box component="li" sx={[{ py: 1.5, '&:first-of-type': { pt: 0 }, '&:last-of-type': { pb: 0 } }, ...(Array.isArray(sx) ? sx : [sx])]}>{children}</Box>
}
