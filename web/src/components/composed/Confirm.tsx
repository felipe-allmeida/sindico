import { useState, type ReactElement, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { cx } from '../../lib/cx'
import { Button, type ButtonVariant } from '../base/Button'

const smallAction = 'text-small underline underline-offset-4 disabled:opacity-60'

export type ConfirmProps = {
  label: ReactNode
  /** What a screen reader says for the button, when the label alone does not say what it acts on. */
  name?: string
  /** What happens after the yes, in one sentence. */
  question?: ReactNode
  yes: string
  as?: ButtonVariant | 'link' | 'icon'
  pending?: boolean
  onConfirm: () => void
  className?: string
}

/**
 * Something that is not taken back asks once more in the place of its own button: the button gives way
 * to the yes and the way back, and no window opens. As a link or an icon it stays small, inside a line.
 */
export function Confirm({ label, name, question, yes, as = 'danger', pending, onConfirm, className }: ConfirmProps): ReactElement {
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
