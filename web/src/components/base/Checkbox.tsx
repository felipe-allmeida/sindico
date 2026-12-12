import type { ComponentProps, ReactElement } from 'react'
import { cx } from '../../lib/cx'

export type CheckboxProps = Omit<ComponentProps<'input'>, 'type'>

/** A box to tick, with its text beside it. */
export function Checkbox({ children, className, ...props }: CheckboxProps): ReactElement {
  return (
    <label className={cx('flex items-center gap-2 text-body', className)}>
      <input type="checkbox" {...props} className="size-4 accent-accent" />
      {children}
    </label>
  )
}
