import type { ReactElement } from 'react'
import { percentTone } from '../../lib/labels'

const ringStroke = { good: 'stroke-good', wait: 'stroke-warn', bad: 'stroke-danger', off: '' }
const ringLength = 2 * Math.PI * 42

export type RingProps = {
  /** From 0 to 100, or null when there is nothing to measure. */
  percent: number | null
  size?: number
}

/** A share from 0 to 100 drawn as a ring, with the number in the middle. The colour follows percentTone. */
export function Ring({ percent, size = 88 }: RingProps): ReactElement {
  return (
    <span className="relative inline-grid flex-none place-items-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" aria-hidden className="absolute inset-0 -rotate-90">
        <circle cx="50" cy="50" r="42" fill="none" strokeWidth="10" className="stroke-line" />
        {percent !== null && percent > 0 && (
          <circle cx="50" cy="50" r="42" fill="none" strokeWidth="10" strokeLinecap="round"
            strokeDasharray={`${(ringLength * Math.min(percent, 100)) / 100} ${ringLength}`} className={ringStroke[percentTone(percent)]} />
        )}
      </svg>
      <b className="relative font-display text-heading font-bold tabular-nums leading-none">{percent === null ? '—' : `${percent}%`}</b>
    </span>
  )
}
