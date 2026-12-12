import type { ReactElement } from 'react'
import { cx } from '../../lib/cx'
import { initials } from '../../lib/labels'

export type AvatarProps = {
  name: string
  large?: boolean
}

/** A person, by the initials of their name. */
export function Avatar({ name, large }: AvatarProps): ReactElement {
  return (
    <span
      aria-hidden
      className={cx(
        'grid flex-none place-items-center rounded-full bg-accent-soft font-bold text-accent',
        large ? 'h-14 w-14 text-title' : 'h-9 w-9 text-caption',
      )}
    >
      {initials(name)}
    </span>
  )
}
