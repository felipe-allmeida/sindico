import FormLabel from '@mui/material/FormLabel'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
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
    <Stack spacing={0.5} sx={{ minWidth: 0 }}>
      <FormLabel htmlFor={htmlFor} sx={{ typography: 'body2', fontWeight: 600, color: 'text.secondary' }}>{label}</FormLabel>
      {children}
      {hint && !error && <Typography variant="caption" sx={{ color: 'text.secondary' }}>{hint}</Typography>}
      {error && <Typography id={`${htmlFor}-error`} variant="caption" sx={{ fontWeight: 600, color: 'error.main' }}>{error}</Typography>}
    </Stack>
  )
}
