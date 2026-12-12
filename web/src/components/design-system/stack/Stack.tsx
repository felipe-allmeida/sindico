import MuiStack from '@mui/material/Stack'
import type { StackProps as MuiStackProps } from '@mui/material/Stack'
import type { Breakpoint } from '@mui/material/styles'
import type { CSSProperties, ReactElement } from 'react'

type Responsive<T> = T | Partial<Record<Breakpoint, T>>

export type StackProps = Pick<MuiStackProps, 'children' | 'spacing' | 'direction'> & {
  component?: 'div' | 'header' | 'dl'
  alignItems?: Responsive<CSSProperties['alignItems']>
  justifyContent?: Responsive<CSSProperties['justifyContent']>
  wrap?: boolean
}

export function Stack({ component = 'div', alignItems, justifyContent, wrap, ...props }: StackProps): ReactElement {
  return <MuiStack {...props} component={component} useFlexGap sx={{ alignItems, justifyContent, flexWrap: wrap ? 'wrap' : undefined }} />
}
