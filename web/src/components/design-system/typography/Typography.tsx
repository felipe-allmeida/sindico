import MuiTypography from '@mui/material/Typography'
import type { TypographyProps as MuiTypographyProps } from '@mui/material/Typography'
import type { ReactElement } from 'react'

export type TypographyProps = Pick<MuiTypographyProps, 'children' | 'variant' | 'role'> & {
  component?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'p' | 'span' | 'strong' | 'dt' | 'dd'
  maxLines?: number
  preserveLineBreaks?: boolean
}

export function Typography({ component = 'p', maxLines, preserveLineBreaks, ...props }: TypographyProps): ReactElement {
  const lineClamp = maxLines === undefined ? undefined : {
    display: '-webkit-box',
    WebkitBoxOrient: 'vertical',
    WebkitLineClamp: maxLines,
    overflow: 'hidden',
    overflowWrap: 'anywhere',
  } as const
  return <MuiTypography {...props} component={component} sx={{ whiteSpace: preserveLineBreaks ? 'pre-wrap' : undefined, ...lineClamp }} />
}
