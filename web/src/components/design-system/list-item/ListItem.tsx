import MuiListItem from '@mui/material/ListItem'
import type { ListItemProps as MuiListItemProps } from '@mui/material/ListItem'
import type { ReactElement } from 'react'

export type ListItemProps = Pick<MuiListItemProps, 'children'>

export function ListItem(props: ListItemProps): ReactElement {
  return <MuiListItem {...props} />
}
