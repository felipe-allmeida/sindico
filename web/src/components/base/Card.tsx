import type { ReactElement, ReactNode } from 'react'
import { cx } from '../../lib/cx'

/** The look of a link to another screen in the corner of a card. */
export const cardHeaderLinkStyle = 'text-small underline underline-offset-4 text-nowrap'

export type CardProps = {
  title?: ReactNode
  /** One action in the corner of the card, such as a link to the full list. */
  action?: ReactNode
  children: ReactNode
  className?: string
}

/** A block of a screen, with a name and one action. */
export function Card({ title, action, children, className }: CardProps): ReactElement {
  return (
    <section className={cx('rounded-card border border-line bg-surface p-5', className)}>
      {(title || action) && (
        <div className="mb-3 flex items-baseline justify-between gap-3">
          {title && <h2 className="text-title font-bold">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  )
}
