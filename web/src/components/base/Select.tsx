import type { ComponentProps, ReactElement } from 'react'
import { cx } from '../../lib/cx'
import { inputClass } from './Input'

export type SelectProps = ComponentProps<'select'>

export function Select({ className, ...props }: SelectProps): ReactElement {
  return <select {...props} className={cx(inputClass, className)} />
}
