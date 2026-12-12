import { useEffect, useState, type ButtonHTMLAttributes, type ComponentProps, type ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router'
import { useTranslation } from 'react-i18next'
import { initials, percentTone } from '../lib/labels'
import { setTheme, themes, useTheme, type Theme } from '../lib/theme'

export function cx(...names: (string | false | null | undefined)[]) {
  return names.filter(Boolean).join(' ')
}

export function Card({ title, action, children, className }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx('rounded-card border border-line bg-surface p-5', className)}>
      {(title || action) && (
        <div className="mb-3 flex items-baseline justify-between gap-3">
          {title && <h2 className="text-title font-bold">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

type Variant = 'primary' | 'ghost' | 'danger'
type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }

function buttonClass(variant: Variant, className?: string) {
  return cx(
    'inline-flex items-center justify-center gap-2 rounded-full px-4 py-2 text-body font-semibold transition disabled:cursor-not-allowed disabled:opacity-50',
    variant === 'primary' && 'bg-accent text-accent-ink hover:brightness-110',
    variant === 'ghost' && 'border border-line bg-surface text-ink hover:bg-accent-soft',
    variant === 'danger' && 'border border-danger bg-surface text-danger hover:bg-danger-soft',
    className,
  )
}

export function Button({ variant = 'primary', className, ...props }: ButtonProps) {
  return <button type="button" {...props} className={buttonClass(variant, className)} />
}

/** A link to another screen that looks like a button. */
export function LinkButton({ variant = 'primary', className, ...props }: LinkProps & { variant?: Variant }) {
  return <Link {...props} className={buttonClass(variant, className)} />
}

export function Field({ label, htmlFor, error, hint, children }: { label: string; htmlFor: string; error?: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={htmlFor} className="text-small font-semibold text-muted">{label}</label>
      {children}
      {hint && !error && <p className="text-caption text-muted">{hint}</p>}
      {error && <p id={`${htmlFor}-error`} className="text-caption font-semibold text-danger">{error}</p>}
    </div>
  )
}

export const inputClass =
  'w-full rounded-field border border-line bg-surface px-3 py-2 text-ink placeholder:text-muted/70 disabled:bg-paper disabled:text-muted aria-[invalid=true]:border-danger'

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input {...props} className={cx(inputClass, className)} />
}

export function Select({ className, ...props }: ComponentProps<'select'>) {
  return <select {...props} className={cx(inputClass, className)} />
}

/** The choice between the look of the device, light and dark. It applies at once and stays on this device. */
export function ThemePicker({ className }: { className?: string }) {
  const { t } = useTranslation()
  const theme = useTheme()
  const label: Record<Theme, string> = { system: t('Same as the device'), light: t('Light'), dark: t('Dark') }
  return (
    <Select aria-label={t('Theme')} value={theme} onChange={(e) => setTheme(e.target.value as Theme)} className={cx('w-auto', className)}>
      {themes.map((option) => <option key={option} value={option}>{label[option]}</option>)}
    </Select>
  )
}

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return <textarea {...props} className={cx(inputClass, className)} />
}

/** A box to tick, with its text beside it. */
export function Checkbox({ children, className, ...props }: Omit<ComponentProps<'input'>, 'type'>) {
  return (
    <label className={cx('flex items-center gap-2 text-body', className)}>
      <input type="checkbox" {...props} className="size-4 accent-accent" />
      {children}
    </label>
  )
}

/** One choice among a few, all in sight. */
export function RadioGroup<T extends string>({ name, value, onChange, options }: { name: string; value: T; onChange: (value: T) => void; options: readonly (readonly [T, string])[] }) {
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-2 text-body">
      {options.map(([option, label]) => (
        <label key={option} className="flex items-center gap-2">
          <input type="radio" name={name} className="size-4 accent-accent" checked={value === option} onChange={() => onChange(option)} />
          {label}
        </label>
      ))}
    </div>
  )
}

export function Avatar({ name, large }: { name: string; large?: boolean }) {
  return (
    <span
      aria-hidden
      className={cx(
        'grid flex-none place-items-center rounded-full bg-accent-soft font-bold text-accent',
        large ? 'h-14 w-14 text-title' : 'h-9 w-9 text-caption',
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

/** How something stands, in a few words on the colour of its state. */
export function StatusTag({ tone, children }: { tone: keyof typeof toneClass; children: ReactNode }) {
  return <span className={cx('inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-caption font-semibold', toneClass[tone])}>{children}</span>
}

export function Tag({ children }: { children: ReactNode }) {
  return <span className="inline-block whitespace-nowrap rounded-tag border border-line px-1.5 text-caption text-muted">{children}</span>
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return <p role="alert" className="rounded-field bg-danger-soft px-3 py-2 text-small font-semibold text-danger">{children}</p>
}

/** A few words beside the button just pressed, saying that it worked. */
export function Done({ children }: { children: ReactNode }) {
  return <span role="status" className="text-small font-semibold text-good">{children}</span>
}

/** The words of a Done, which leave by themselves after a while. */
export function useDone(lasts = 6000) {
  const [text, setText] = useState<string | null>(null)
  useEffect(() => {
    if (text === null) return
    const timer = setTimeout(() => setText(null), lasts)
    return () => clearTimeout(timer)
  }, [text, lasts])
  return [text, setText] as const
}

const smallAction = 'text-small underline underline-offset-4 disabled:opacity-60'

/**
 * Something that is not taken back asks once more in the place of its own button: the button gives way
 * to the yes and the way back, and no window opens. As a link or an icon it stays small, inside a line.
 */
export function Confirm({ label, name, question, yes, as = 'danger', pending, onConfirm, className }: {
  label: ReactNode
  /** What a screen reader says for the button, when the label alone does not say what it acts on. */
  name?: string
  /** What happens after the yes, in one sentence. */
  question?: ReactNode
  yes: string
  as?: Variant | 'link' | 'icon'
  pending?: boolean
  onConfirm: () => void
  className?: string
}) {
  const { t } = useTranslation()
  const [state, setState] = useState<'still' | 'asking' | 'back'>('still')
  const small = as === 'link' || as === 'icon'

  if (state !== 'asking') {
    const ask = { 'aria-label': name, disabled: pending, autoFocus: state === 'back', onClick: () => setState('asking') }
    if (as === 'link') return <button type="button" {...ask} className={cx(smallAction, 'text-muted', className)}>{label}</button>
    if (as === 'icon') return <button type="button" {...ask} className={cx('grid h-6 w-6 place-items-center rounded-full text-muted hover:bg-danger-soft hover:text-danger', className)}>{label}</button>
    return <Button variant={as} {...ask} className={className}>{label}</Button>
  }

  const confirm = () => { setState('still'); onConfirm() }
  return (
    <span role="group" aria-label={name} className={cx('inline-flex flex-wrap items-center', small ? 'gap-x-3 gap-y-1' : 'gap-2', className)}
      onKeyDown={(event) => { if (event.key === 'Escape') setState('back') }}>
      {question && <span className={cx('text-small', small && 'text-muted')}>{question}</span>}
      {small ? (
        <span className="inline-flex items-center gap-3 whitespace-nowrap">
          <button type="button" onClick={confirm} className={cx(smallAction, 'font-semibold text-danger')}>{yes}</button>
          <button type="button" autoFocus onClick={() => setState('back')} className={cx(smallAction, 'text-muted')}>{t('Go back')}</button>
        </span>
      ) : (
        <span className="inline-flex items-center gap-2 whitespace-nowrap">
          <Button variant={as === 'primary' ? 'primary' : 'danger'} onClick={confirm}>{yes}</Button>
          <Button variant="ghost" autoFocus onClick={() => setState('back')}>{t('Go back')}</Button>
        </span>
      )}
    </span>
  )
}

/** What a list or a card says when it has nothing to show, with what to do about it when there is something. */
export function EmptyState({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-muted">{children}</p>
      {action}
    </div>
  )
}

/** Things one under the other, with a line between them. */
export function List({ children, className }: { children: ReactNode; className?: string }) {
  return <ul className={cx('flex flex-col divide-y divide-line', className)}>{children}</ul>
}

export function ListItem({ children, className }: { children: ReactNode; className?: string }) {
  return <li className={cx('py-3 first:pt-0 last:pb-0', className)}>{children}</li>
}

/** A screen: its name, what it is for, its main action, and its content one block under the other. */
export function Page({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-5">{children}</div>
}

export function PageHeader({ title, description, children }: { title: ReactNode; description?: ReactNode; children?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-display leading-tight">{title}</h1>
        {description && <p className="text-muted">{description}</p>}
      </div>
      {children}
    </header>
  )
}

/** The top of a screen about one thing: the way back to the list, its name, and what is known about it. */
export function DetailHeader({ back, backLabel, title, children }: { back: string; backLabel: string; title: ReactNode; children?: ReactNode }) {
  return (
    <header className="flex flex-col gap-2">
      <Link to={back} className="w-fit text-small text-muted underline underline-offset-4">‹ {backLabel}</Link>
      <h1 className="text-headline leading-tight">{title}</h1>
      {children}
    </header>
  )
}

/** Two columns on a wide screen, the narrow one on the side named, and one column on a phone. */
export function Split({ side = 'right', aside, children }: { side?: 'left' | 'right'; aside: ReactNode; children: ReactNode }) {
  return (
    <div className={cx('grid items-start gap-3', side === 'left' ? 'lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)]' : 'lg:grid-cols-[minmax(0,1fr)_minmax(0,400px)]')}>
      {side === 'left' && aside}
      <div className="flex min-w-0 flex-col gap-3">{children}</div>
      {side === 'right' && aside}
    </div>
  )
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
      <b className="relative font-display text-heading font-bold tabular-nums leading-none">{percent === null ? '—' : `${percent}%`}</b>
    </span>
  )
}
