import MuiLink from '@mui/material/Link'
import type { LinkProps as MuiLinkProps } from '@mui/material/Link'
import type { ReactElement, ReactNode } from 'react'
import { Link as RouterLink } from 'react-router'

export type LinkProps = Pick<MuiLinkProps, 'aria-label' | 'color' | 'rel' | 'target' | 'underline' | 'variant'> & {
  children: ReactNode
  block?: boolean
} & ({ href: string; to?: never } | { to: string; href?: never })

export function Link({ href, to, block, ...props }: LinkProps): ReactElement {
  const sx = block ? { display: 'block', width: '100%', overflowWrap: 'anywhere' } : undefined
  return to === undefined
    ? <MuiLink {...props} href={href} sx={sx} />
    : <MuiLink {...props} component={RouterLink} to={to} sx={sx} />
}
