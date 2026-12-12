import type { ReactElement, ReactNode } from 'react'
import { cx } from '../../lib/cx'

export type ListProps = {
  children: ReactNode
  className?: string
}

export type ListItemProps = ListProps

/** Things one under the other, with a line between them. */
export function List({ children, className }: ListProps): ReactElement {
  return <ul className={cx('flex flex-col divide-y divide-line', className)}>{children}</ul>
}

export function ListItem({ children, className }: ListItemProps): ReactElement {
  return <li className={cx('py-3 first:pt-0 last:pb-0', className)}>{children}</li>
}
