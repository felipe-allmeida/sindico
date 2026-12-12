import type { ReactElement, ReactNode } from 'react'
import { cx } from '../../lib/cx'

/** The colours of a state, always next to words and never alone: right, attention, failure and not judged. */
export const toneClass = {
  good: 'bg-good-soft text-good',
  wait: 'bg-flag-soft text-flag',
  bad: 'bg-danger-soft text-danger',
  off: 'border border-line text-muted',
}

export type StatusTagProps = {
  tone: keyof typeof toneClass
  children: ReactNode
}

/** How something stands, in a few words on the colour of its state. */
export function StatusTag({ tone, children }: StatusTagProps): ReactElement {
  return <span className={cx('inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-caption font-semibold', toneClass[tone])}>{children}</span>
}
