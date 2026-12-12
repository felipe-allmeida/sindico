import type { ReactElement, ReactNode } from 'react'
import { Link } from 'react-router'

export type DetailHeaderProps = {
  /** The address of the list this item belongs to. */
  back: string
  backLabel: string
  title: ReactNode
  children?: ReactNode
}

/** The top of a screen about one thing: the way back to the list, its name, and what is known about it. */
export function DetailHeader({ back, backLabel, title, children }: DetailHeaderProps): ReactElement {
  return (
    <header className="flex flex-col gap-2">
      <Link to={back} className="w-fit text-small text-muted underline underline-offset-4">‹ {backLabel}</Link>
      <h1 className="text-headline leading-tight">{title}</h1>
      {children}
    </header>
  )
}
