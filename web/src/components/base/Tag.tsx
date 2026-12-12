import type { ReactElement, ReactNode } from 'react'

export type TagProps = { children: ReactNode }

/** A word that sorts something, such as its category, with no state in it. */
export function Tag({ children }: TagProps): ReactElement {
  return <span className="inline-block whitespace-nowrap rounded-tag border border-line px-1.5 text-caption text-muted">{children}</span>
}
