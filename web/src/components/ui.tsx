import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { initials, percentTone } from '../lib/labels'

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

/** The colours of a state, always next to words and never alone: right, attention, failure and not judged. */
export const toneClass = {
  good: 'bg-good-soft text-good',
  wait: 'bg-flag-soft text-flag',
  bad: 'bg-danger-soft text-danger',
  off: 'border border-line text-muted',
}

export function Tag({ children }: { children: ReactNode }) {
  return <span className="inline-block whitespace-nowrap rounded-md border border-line px-1.5 text-[12.5px] text-muted">{children}</span>
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-[14.5px] font-semibold text-danger">{children}</p>
}

export function Done({ children }: { children: ReactNode }) {
  return <p role="status" className="text-[14px] font-semibold text-good">{children}</p>
}

export function Loading({ label }: { label?: string }) {
  const { t } = useTranslation()
  return <p role="status" className="py-6 text-muted">{label ?? t('Loading…')}</p>
}

const ringStroke = { good: 'stroke-good', wait: 'stroke-warn', bad: 'stroke-danger', off: '' }
const ringLength = 2 * Math.PI * 42

/** A share from 0 to 100 drawn as a ring, with the number in the middle. The colour follows percentTone. */
export function Ring({ percent, size = 88 }: { percent: number | null; size?: number }) {
  return (
    <span className="relative inline-grid flex-none place-items-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" aria-hidden className="absolute inset-0 -rotate-90">
        <circle cx="50" cy="50" r="42" fill="none" strokeWidth="10" className="stroke-line" />
        {percent !== null && percent > 0 && (
          <circle cx="50" cy="50" r="42" fill="none" strokeWidth="10" strokeLinecap="round"
            strokeDasharray={`${(ringLength * Math.min(percent, 100)) / 100} ${ringLength}`} className={ringStroke[percentTone(percent)]} />
        )}
      </svg>
      <b className="relative font-display text-[21px] font-bold tabular-nums leading-none">{percent === null ? '—' : `${percent}%`}</b>
    </span>
  )
}
