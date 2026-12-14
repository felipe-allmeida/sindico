import Box from '@mui/material/Box'
import type { SxProps, Theme } from '@mui/material/styles'
import type { ChangeEvent, ReactElement } from 'react'

/** The file types the API accepts as a receipt or a quote. */
export const acceptedFiles = 'application/pdf,image/jpeg,image/png,image/webp'

/** The file types the API reads as a statement of the administrator: the Excel of its panel and the PDF it closes each month. */
export const acceptedStatements = '.xlsx,.pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/pdf'

/** The file types the API reads as a list of units and people: Excel, CSV and PDF. */
export const acceptedRosters = '.xlsx,.csv,.pdf,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv,application/pdf'

export type FileFieldProps = {
  id: string
  onChange: (file: File | null) => void
  sx?: SxProps<Theme>
  /** The file types offered; a receipt or a quote when not given. */
  accept?: string
}

/** The field and the round button inside it that opens the files of the device. */
const fileSx = {
  display: 'block', width: 1, typography: 'body2', color: 'text.secondary',
  '&::file-selector-button': {
    font: 'inherit', mr: 1.5, borderRadius: 999, border: 1, borderColor: 'divider', bgcolor: 'background.paper',
    px: 1.5, py: 0.75, fontWeight: 600, color: 'text.primary',
  },
} as const

/** A file field for a receipt or a quote document, or for another kind of file when `accept` says so. */
export function FileField({ id, onChange, sx, accept = acceptedFiles }: FileFieldProps): ReactElement {
  return (
    <Box component="input" id={id} type="file" accept={accept} onChange={(e: ChangeEvent<HTMLInputElement>) => onChange(e.target.files?.[0] ?? null)}
      sx={[fileSx, ...(Array.isArray(sx) ? sx : [sx])]} />
  )
}
