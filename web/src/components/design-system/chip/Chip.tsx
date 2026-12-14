import MuiChip from '@mui/material/Chip'
import type { ChipProps as MuiChipProps } from '@mui/material/Chip'
import type { ReactElement } from 'react'

export type ChipProps = Pick<MuiChipProps, 'color' | 'variant' | 'size' | 'avatar'> & {
  label: string
}

export function Chip(props: ChipProps): ReactElement {
  return <MuiChip {...props} />
}
