import FormHelperText from '@mui/material/FormHelperText'
import FormLabel from '@mui/material/FormLabel'
import Stack from '@mui/material/Stack'
import type { ReactElement, ReactNode } from 'react'

export type LabelProps = {
  htmlFor: string
  label: string
  helperText?: ReactNode
  helperTextId?: string
  required?: boolean
  disabled?: boolean
  error?: boolean
  fullWidth?: boolean
  children: ReactNode
}

export function Label({
  htmlFor, label, helperText, helperTextId, required, disabled, error, fullWidth = true, children,
}: LabelProps): ReactElement {
  const hasHelperText = helperText != null && helperText !== '' && typeof helperText !== 'boolean'

  return (
    <Stack sx={{ width: fullWidth ? '100%' : 'fit-content', maxWidth: '100%', minWidth: 0 }}>
      <FormLabel
        htmlFor={htmlFor}
        required={required}
        disabled={disabled}
        error={error}
        sx={{ mb: 0.5, fontSize: 'body2.fontSize' }}
      >
        {label}
      </FormLabel>
      {children}
      { hasHelperText && 
        <FormHelperText
          component="div"
          id={helperTextId}
          error={error}
          disabled={disabled}
          aria-live="polite"
          aria-atomic="true"
          sx={{ m: 0, mt: 0.5 }}
        >
          {helperText}
        </FormHelperText>
      }
    </Stack>
  )
}
