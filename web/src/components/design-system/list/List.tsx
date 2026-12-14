import MuiList from '@mui/material/List'
import type { ListProps as MuiListProps } from '@mui/material/List'
import type { ReactElement } from 'react'

export type ListProps = Pick<MuiListProps, 'children' | 'aria-label'> & {
  ordered?: boolean
}

export function List({ ordered = false, ...props }: ListProps): ReactElement {
  return <MuiList {...props} component={ordered ? 'ol' : 'ul'} role="list" />
}
