import type { ComponentProps, ReactElement } from 'react'
import { cx } from '../../lib/cx'
import { inputClass } from './Input'

export type TextareaProps = ComponentProps<'textarea'>

export function Textarea({ className, ...props }: TextareaProps): ReactElement {
  return <textarea {...props} className={cx(inputClass, className)} />
}
