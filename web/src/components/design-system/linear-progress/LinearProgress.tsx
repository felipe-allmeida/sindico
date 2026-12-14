import MuiLinearProgress from '@mui/material/LinearProgress'
import type { LinearProgressProps as MuiLinearProgressProps } from '@mui/material/LinearProgress'
import type { ReactElement } from 'react'

type MeasuredProgress = Pick<MuiLinearProgressProps, 'min' | 'max'> & { value: number }

export type LinearProgressProps = Pick<MuiLinearProgressProps, 'id' | 'color'> & {
  label: string
} & (
  | { variant?: 'indeterminate' | 'query'; value?: never; valueBuffer?: never; min?: never; max?: never }
  | (MeasuredProgress & { variant: 'determinate'; valueBuffer?: never })
  | (MeasuredProgress & { variant: 'buffer'; valueBuffer: number })
)

export function LinearProgress({ label, ...props }: LinearProgressProps): ReactElement {
  return <MuiLinearProgress {...props} aria-label={label} />
}
