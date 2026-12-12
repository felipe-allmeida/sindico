import type { ButtonHTMLAttributes, ReactElement } from 'react'
import { Link, type LinkProps } from 'react-router'
import { cx } from '../../lib/cx'

/** The filled button is the main action, the outlined one is for the rest, the red one removes or closes. */
export type ButtonVariant = 'primary' | 'ghost' | 'danger'

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }

export type LinkButtonProps = LinkProps & { variant?: ButtonVariant }

function buttonClass(variant: ButtonVariant, className?: string) {
  return cx(
    'inline-flex items-center justify-center gap-2 rounded-full px-4 py-2 text-body font-semibold transition disabled:cursor-not-allowed disabled:opacity-50',
    variant === 'primary' && 'bg-accent text-accent-ink hover:brightness-110',
    variant === 'ghost' && 'border border-line bg-surface text-ink hover:bg-accent-soft',
    variant === 'danger' && 'border border-danger bg-surface text-danger hover:bg-danger-soft',
    className,
  )
}

export function Button({ variant = 'primary', className, ...props }: ButtonProps): ReactElement {
  return <button type="button" {...props} className={buttonClass(variant, className)} />
}

/** A link to another screen that looks like a button. */
export function LinkButton({ variant = 'primary', className, ...props }: LinkButtonProps): ReactElement {
  return <Link {...props} className={buttonClass(variant, className)} />
}
