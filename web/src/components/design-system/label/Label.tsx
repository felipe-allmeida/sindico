import FormHelperText from '@mui/material/FormHelperText'
import FormLabel from '@mui/material/FormLabel'
import Stack from '@mui/material/Stack'
import type { ReactElement, ReactNode } from 'react'

export type LabelProps = {
  label: string
  helperText?: ReactNode
  helperTextId?: string
  required?: boolean
  disabled?: boolean
  error?: boolean
  fullWidth?: boolean
  children: ReactNode
} & ({ htmlFor: string; labelId?: string } | { htmlFor?: never; labelId: string })

export function hasLabelHelperText(helperText: ReactNode): boolean {
  return helperText != null && helperText !== '' && typeof helperText !== 'boolean'
}

export function Label({
  htmlFor, labelId, label, helperText, helperTextId, required, disabled, error, fullWidth = true, children,
}: LabelProps): ReactElement {
  return (
    <Stack sx={{ width: fullWidth ? '100%' : 'fit-content', maxWidth: '100%', minWidth: 0 }}>
      <FormLabel
        component={htmlFor === undefined ? 'span' : 'label'}
        htmlFor={htmlFor}
        id={labelId}
        required={required}
        disabled={disabled}
        error={error}
        sx={{ mb: 0.5, fontSize: 'body2.fontSize' }}
      >
        {label}
      </FormLabel>
      {children}
      {hasLabelHelperText(helperText) && (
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
      )}
    </Stack>
  )
}
