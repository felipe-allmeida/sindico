import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { initials } from '../lib/labels'

export function cx(...names: (string | false | null | undefined)[]) {
  return names.filter(Boolean).join(' ')
}

export function Card({ title, action, children, className }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx('rounded-2xl border border-line bg-surface p-5', className)}>
      {(title || action) && (
        <div className="mb-3 flex items-baseline justify-between gap-3">
          {title && <h2 className="text-[17px] font-bold">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger' }

export function Button({ variant = 'primary', className, ...props }: ButtonProps) {
  return (
    <button
      type="button"
      {...props}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-full px-4 py-2 text-[15px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-50',
        variant === 'primary' && 'bg-accent text-accent-ink hover:brightness-110',
        variant === 'ghost' && 'border border-line bg-surface text-ink hover:bg-accent-soft',
        variant === 'danger' && 'border border-danger bg-surface text-danger hover:bg-danger-soft',
        className,
      )}
    />
  )
}

export function Field({ label, htmlFor, error, hint, children }: { label: string; htmlFor: string; error?: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={htmlFor} className="text-[14px] font-semibold text-muted">{label}</label>
      {children}
      {hint && !error && <p className="text-[13px] text-muted">{hint}</p>}
      {error && <p id={`${htmlFor}-error`} className="text-[13.5px] font-semibold text-danger">{error}</p>}
    </div>
  )
}

export const inputClass =
  'w-full rounded-lg border border-line bg-surface px-3 py-2 text-ink placeholder:text-muted/70 disabled:bg-paper disabled:text-muted aria-[invalid=true]:border-danger'

export function Avatar({ name, large }: { name: string; large?: boolean }) {
  return (
    <span
      aria-hidden
      className={cx(
        'grid flex-none place-items-center rounded-full bg-accent-soft font-bold text-accent',
        large ? 'h-14 w-14 text-lg' : 'h-9 w-9 text-[13px]',
      )}
    >
      {initials(name)}
    </span>
  )
}

export function Tag({ children }: { children: ReactNode }) {
  return <span className="inline-block whitespace-nowrap rounded-md border border-line px-1.5 text-[12.5px] text-muted">{children}</span>
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-[14.5px] font-semibold text-danger">{children}</p>
}

export function Done({ children }: { children: ReactNode }) {
  return <p role="status" className="text-[14px] font-semibold text-accent">{children}</p>
}

export function Loading({ label }: { label?: string }) {
  const { t } = useTranslation()
  return <p role="status" className="py-6 text-muted">{label ?? t('Loading…')}</p>
}
