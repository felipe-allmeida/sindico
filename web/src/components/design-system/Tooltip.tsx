import MuiTooltip from '@mui/material/Tooltip'
import type { TooltipProps as MuiTooltipProps } from '@mui/material/Tooltip'
import type { ReactElement } from 'react'

export type TooltipProps = Pick<MuiTooltipProps, 'children' | 'describeChild' | 'placement' | 'title'>

export function Tooltip({ describeChild = true, ...props }: TooltipProps): ReactElement {
  return <MuiTooltip {...props} describeChild={describeChild} />
}
