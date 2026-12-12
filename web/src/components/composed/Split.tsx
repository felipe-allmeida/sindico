import type { ReactElement, ReactNode } from 'react'
import { cx } from '../../lib/cx'

export type SplitProps = {
  side?: 'left' | 'right'
  /** The narrow column. */
  aside: ReactNode
  children: ReactNode
}

/** Two columns on a wide screen, the narrow one on the side named, and one column on a phone. */
export function Split({ side = 'right', aside, children }: SplitProps): ReactElement {
  return (
    <div className={cx('grid items-start gap-3', side === 'left' ? 'lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)]' : 'lg:grid-cols-[minmax(0,1fr)_minmax(0,400px)]')}>
      {side === 'left' && aside}
      <div className="flex min-w-0 flex-col gap-3">{children}</div>
      {side === 'right' && aside}
    </div>
  )
}
