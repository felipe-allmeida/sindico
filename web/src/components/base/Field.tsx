import type { ReactElement, ReactNode } from 'react'

export type FieldProps = {
  label: string
  /** The id of the field inside, which the label points to. */
  htmlFor: string
  error?: string
  hint?: ReactNode
  children: ReactNode
}

/** A field with its label, its hint and its error. */
export function Field({ label, htmlFor, error, hint, children }: FieldProps): ReactElement {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={htmlFor} className="text-small font-semibold text-muted">{label}</label>
      {children}
      {hint && !error && <p className="text-caption text-muted">{hint}</p>}
      {error && <p id={`${htmlFor}-error`} className="text-caption font-semibold text-danger">{error}</p>}
    </div>
  )
}
