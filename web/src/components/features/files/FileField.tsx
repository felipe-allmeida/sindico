import type { ReactElement } from 'react'
import { cx } from '../../../lib/cx'

/** The file types the API accepts as a receipt or a quote. */
export const acceptedFiles = 'application/pdf,image/jpeg,image/png,image/webp'

/** The file types the API reads as a statement of the administrator: the Excel of its panel and the PDF it closes each month. */
export const acceptedStatements = '.xlsx,.pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/pdf'

/** The file types the API reads as a list of units and people: Excel, CSV and PDF. */
export const acceptedRosters = '.xlsx,.csv,.pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv,application/pdf'

export type FileFieldProps = {
  id: string
  onChange: (file: File | null) => void
  className?: string
  /** The file types offered; a receipt or a quote when not given. */
  accept?: string
}

/** A file field for a receipt or a quote document, or for another kind of file when `accept` says so. */
export function FileField({ id, onChange, className, accept = acceptedFiles }: FileFieldProps): ReactElement {
  return (
    <input id={id} type="file" accept={accept} onChange={(e) => onChange(e.target.files?.[0] ?? null)}
      className={cx('block w-full text-small text-muted file:mr-3 file:rounded-full file:border file:border-line file:bg-surface file:px-3 file:py-1.5 file:font-semibold file:text-ink', className)} />
  )
}
