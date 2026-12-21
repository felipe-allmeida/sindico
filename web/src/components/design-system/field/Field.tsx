import Box from '@mui/material/Box'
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
  /** A small action about the field, at the end of the line of the label, such as Create or change the password. */
  action?: ReactNode
  children: ReactNode
}

/** A field with its label, its hint and its error. */
export function Field({ label, htmlFor, error, hint, action, children }: FieldProps): ReactElement {
  const labelled = <FormLabel htmlFor={htmlFor} sx={{ typography: 'body2', fontWeight: 600, color: 'text.secondary' }}>{label}</FormLabel>
  return (
    <Stack spacing={0.5} sx={{ minWidth: 0 }}>
      {action ? <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 1 }}>{labelled}{action}</Box> : labelled}
      {children}
      {hint && !error && <Typography variant="caption" sx={{ color: 'text.secondary' }}>{hint}</Typography>}
      {error && <Typography id={`${htmlFor}-error`} variant="caption" sx={{ fontWeight: 600, color: 'error.main' }}>{error}</Typography>}
    </Stack>
  )
}
