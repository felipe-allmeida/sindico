import Box from '@mui/material/Box'
import Paper from '@mui/material/Paper'
import Typography from '@mui/material/Typography'
import type { SxProps, Theme } from '@mui/material/styles'
import type { ReactElement, ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router'

export type CardProps = {
  title?: ReactNode
  /** One action in the corner of the card, such as a link to the full list. */
  action?: ReactNode
  children: ReactNode
  sx?: SxProps<Theme>
}

/** A block of a screen, with a name and one action. */
export function Card({ title, action, children, sx }: CardProps): ReactElement {
  return (
    <Paper component="section" variant="outlined" sx={[{ borderRadius: 2, p: 2.5, minWidth: 0 }, ...(Array.isArray(sx) ? sx : [sx])]}>
      {(title || action) && (
        <Box sx={{ mb: 1.5, display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 1.5 }}>
          {title && <Typography variant="title" component="h2">{title}</Typography>}
          {action}
        </Box>
      )}
      {children}
    </Paper>
  )
}

export type CardLinkProps = Pick<LinkProps, 'to' | 'children' | 'aria-label'>

/** A link to another screen in the corner of a card. */
export function CardLink(props: CardLinkProps): ReactElement {
  return <Typography component={Link} {...props} variant="body2" sx={{ textDecoration: 'underline', textUnderlineOffset: 4, whiteSpace: 'nowrap', color: 'inherit' }} />
}
