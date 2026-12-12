import type { ReactElement, ReactNode } from 'react'

export type PageProps = { children: ReactNode }

/** A screen: its name, what it is for, its main action, and its content one block under the other. */
export function Page({ children }: PageProps): ReactElement {
  return <div className="flex flex-col gap-5">{children}</div>
}
