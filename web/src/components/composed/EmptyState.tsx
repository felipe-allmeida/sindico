import type { ReactElement, ReactNode } from 'react'

export type EmptyStateProps = {
  children: ReactNode
  /** What fills the list, when the person can do it. */
  action?: ReactNode
}

/** What a list or a card says when it has nothing to show, with what to do about it when there is something. */
export function EmptyState({ children, action }: EmptyStateProps): ReactElement {
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-muted">{children}</p>
      {action}
    </div>
  )
}
