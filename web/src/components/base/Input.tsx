import type { ComponentProps, ReactElement } from 'react'
import { cx } from '../../lib/cx'

/** The look shared by Input, Select and Textarea. */
export const inputClass =
  'w-full rounded-field border border-line bg-surface px-3 py-2 text-ink placeholder:text-muted/70 disabled:bg-paper disabled:text-muted aria-[invalid=true]:border-danger'

export type InputProps = ComponentProps<'input'>

export function Input({ className, ...props }: InputProps): ReactElement {
  return <input {...props} className={cx(inputClass, className)} />
}
