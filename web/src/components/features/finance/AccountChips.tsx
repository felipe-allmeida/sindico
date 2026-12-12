import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { cx } from '../../../lib/cx'
import { accountLabel } from '../../../lib/labels'
import { chip, chipOff, chipOn } from './chips'

export type AccountChipsProps = {
  accounts: string[]
  /** `null` is every account the person reads and the empty text is the general one. */
  chosen: string | null
  onChange: (account: string | null) => void
}

/** One account or all of them. Shows nothing when the building has a single account. */
export function AccountChips({ accounts, chosen, onChange }: AccountChipsProps): ReactElement | null {
  const { t } = useTranslation()
  if (accounts.length === 0) return null
  return (
    <div role="group" aria-label={t('Accounts')} className="flex flex-wrap gap-2">
      {[null, '', ...accounts].map((option) => (
        <button key={option ?? 'all'} type="button" aria-pressed={chosen === option} onClick={() => onChange(option)}
          className={cx(chip, chosen === option ? chipOn : chipOff)}>
          {option === null ? t('All accounts') : accountLabel(option)}
        </button>
      ))}
    </div>
  )
}
