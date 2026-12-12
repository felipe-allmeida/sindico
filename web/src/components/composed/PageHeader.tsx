import type { ReactElement, ReactNode } from 'react'

export type PageHeaderProps = {
  title: ReactNode
  description?: ReactNode
  /** The main action of the screen. */
  children?: ReactNode
}

/** The name of a screen, a line about it and its main action. */
export function PageHeader({ title, description, children }: PageHeaderProps): ReactElement {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-display leading-tight">{title}</h1>
        {description && <p className="text-muted">{description}</p>}
      </div>
      {children}
    </header>
  )
}
