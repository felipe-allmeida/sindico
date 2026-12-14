import MuiButton, { type ButtonProps as MuiButtonProps } from '@mui/material/Button'
import type { ReactElement } from 'react'
import { Link, type LinkProps } from 'react-router'

/** The filled button is the main action, the outlined one is for the rest, the red one removes or closes. */
export type ButtonVariant = 'primary' | 'ghost' | 'danger'

export type ButtonProps = Omit<MuiButtonProps, 'variant' | 'color' | 'href'> & { variant?: ButtonVariant }
export type LinkButtonProps = Omit<MuiButtonProps<typeof Link>, 'variant' | 'color' | 'component'> & Pick<LinkProps, 'to' | 'state' | 'replace'> & {
  variant?: ButtonVariant
}

/** How each kind of button is drawn in MUI. */
function look(variant: ButtonVariant): Pick<MuiButtonProps, 'variant' | 'color'> {
  if (variant === 'primary') return { variant: 'contained', color: 'primary' }
  if (variant === 'danger') return { variant: 'outlined', color: 'error' }
  return { variant: 'outlined', color: 'inherit' }
}

/** The outlined neutral button takes the colour of the line, not of the text, for its border. */
const ghostSx = { borderColor: 'divider', bgcolor: 'background.paper', '&:hover': { bgcolor: 'primary.soft' } }

export function Button({ variant = 'primary', sx, ...props }: ButtonProps): ReactElement {
  return <MuiButton type="button" {...look(variant)} {...props} sx={[variant === 'ghost' && ghostSx, ...(Array.isArray(sx) ? sx : [sx])]} />
}

/** A link to another screen that looks like a button. */
export function LinkButton({ variant = 'primary', sx, ...props }: LinkButtonProps): ReactElement {
  return <MuiButton component={Link} {...look(variant)} {...props} sx={[variant === 'ghost' && ghostSx, ...(Array.isArray(sx) ? sx : [sx])]} />
}
