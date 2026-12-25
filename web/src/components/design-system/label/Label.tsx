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
  /** Keeps the label out of sight and still read by a screen reader. */
  hidden?: boolean
  children: ReactNode
} & ({ htmlFor: string; labelId?: string } | { htmlFor?: never; labelId: string })

/** Out of sight, and still read by a screen reader. */
const visuallyHidden = { position: 'absolute', width: '1px', height: '1px', margin: '-1px', padding: 0, border: 0, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' } as const

export function hasLabelHelperText(helperText: ReactNode): boolean {
  return helperText != null && helperText !== '' && typeof helperText !== 'boolean'
}

export function Label({
  htmlFor, labelId, label, helperText, helperTextId, required, disabled, error, fullWidth = true, hidden = false, children,
}: LabelProps): ReactElement {
  const hasHelperText = hasLabelHelperText(helperText)
  return (
    <Stack sx={{ width: fullWidth ? '100%' : 'fit-content', maxWidth: '100%', minWidth: 0 }}>
      <FormLabel
        component={htmlFor === undefined ? 'span' : 'label'}
        htmlFor={htmlFor}
        id={labelId}
        required={required}
        disabled={disabled}
        error={error}
        sx={hidden ? visuallyHidden : { mb: 0.5, fontSize: 'body2.fontSize' }}
      >
        {label}
      </FormLabel>
      {children}
      {/* The live region is always there, empty when there is nothing to say, so a message that appears later is announced. */}
      <FormHelperText
        component="div"
        id={hasHelperText ? helperTextId : undefined}
        error={error}
        disabled={disabled}
        aria-live="polite"
        aria-atomic="true"
        sx={{ m: 0, mt: hasHelperText ? 0.5 : 0 }}
      >
        {hasHelperText ? helperText : null}
      </FormHelperText>
    </Stack>
  )
}
