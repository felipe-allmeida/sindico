import MuiPagination from '@mui/material/Pagination'
import type { PaginationProps as MuiPaginationProps } from '@mui/material/Pagination'
import type { ReactElement } from 'react'

export type PaginationProps = Pick<
  MuiPaginationProps,
  | 'page' | 'defaultPage' | 'onChange' | 'getItemAriaLabel' | 'boundaryCount' | 'siblingCount'
  | 'showFirstButton' | 'showLastButton' | 'disabled' | 'size' | 'shape' | 'variant' | 'color'
> & {
  label: string
  count: number
}

export function Pagination({ label, ...props }: PaginationProps): ReactElement {
  return <MuiPagination {...props} aria-label={label} />
}
