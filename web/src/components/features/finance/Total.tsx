import type { ReactElement } from 'react'
import { cx } from '../../../lib/cx'

export type TotalProps = {
  label: string
  value: string
  negative?: boolean
  /** What the number is about, in a few words under it. */
  note?: string
}

/** One number of the accounts with its name. It sits inside a description list. */
export function Total({ label, value, negative, note }: TotalProps): ReactElement {
  return (
    <div className="rounded-card border border-line bg-surface p-4">
      <dt className="text-small font-semibold text-muted">{label}</dt>
      <dd className={cx('mt-1 break-words font-display text-headline font-bold leading-tight', negative && 'text-danger')}>{value}</dd>
      {note && <dd className="mt-1 text-caption text-muted">{note}</dd>}
    </div>
  )
}
