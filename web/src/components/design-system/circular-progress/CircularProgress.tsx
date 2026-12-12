import MuiCircularProgress from '@mui/material/CircularProgress'
import type { ReactElement } from 'react'

export type CircularProgressProps = {
  label: string
  value?: number
}

export function CircularProgress({ label, value }: CircularProgressProps): ReactElement {
  return <MuiCircularProgress aria-label={label} variant={value === undefined ? 'indeterminate' : 'determinate'} value={value} />
}
