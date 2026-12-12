import type { ReactElement, ReactNode } from 'react'

export type ErrorNoteProps = { children: ReactNode }

/** What went wrong, read out as soon as it shows. */
export function ErrorNote({ children }: ErrorNoteProps): ReactElement {
  return <p role="alert" className="rounded-field bg-danger-soft px-3 py-2 text-small font-semibold text-danger">{children}</p>
}
