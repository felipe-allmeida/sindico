import { useTranslation } from 'react-i18next'
import { NavLink } from 'react-router'
import { Permission, type Entry } from '../api/types'
import { useCurrentUser } from '../app/me'
import { Button, Tag, cx } from '../components/ui'
import { currentMonth, monthName, shiftMonth, shortDate } from '../lib/dates'
import { accountLabel } from '../lib/labels'
import { formatCents } from '../lib/money'

const chip = 'inline-flex min-h-[40px] items-center rounded-full border px-4 text-small font-semibold'
const chipOn = 'border-accent bg-accent text-accent-ink'
const chipOff = 'border-line bg-surface hover:bg-accent-soft'

/** The screens of the accounts, one beside the other, with the one that is open marked. */
export function FinanceLinks() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const links = [
    { to: '/accounts/panel', label: t('Panel'), show: true },
    { to: '/accounts/summary', label: t('Summary of the month'), show: true },
    { to: '/accounts', label: t('Entries'), show: true },
    { to: '/accounts/import', label: t('Import statement'), show: me.can(Permission.FinanceWrite) },
  ]
  return (
    <nav aria-label={t('Screens of the accounts')} className="flex flex-wrap gap-2">
      {links.filter((link) => link.show).map((link) => (
        <NavLink key={link.to} to={link.to} end className={({ isActive }) => cx(chip, isActive ? chipOn : chipOff)}>{link.label}</NavLink>
      ))}
    </nav>
  )
}

/** The month being looked at, with the way to the month before and to the next, never past the current one. */
export function MonthNav({ month, onChange }: { month: string; onChange: (month: string) => void }) {
  const { t } = useTranslation()
  return (
    <nav aria-label={t('Month')} className="flex items-center gap-3">
      <Button variant="ghost" aria-label={t('Previous month')} onClick={() => onChange(shiftMonth(month, -1))}>‹</Button>
      <b className="min-w-0 flex-1 text-center font-display text-title first-letter:uppercase sm:min-w-[11rem] sm:flex-none">{monthName(month)}</b>
      <Button variant="ghost" aria-label={t('Next month')} disabled={month >= currentMonth()} onClick={() => onChange(shiftMonth(month, 1))}>›</Button>
    </nav>
  )
}

/** One account or all of them: `null` is every account the person reads and the empty text is the general one. */
export function AccountChips({ accounts, chosen, onChange }: { accounts: string[]; chosen: string | null; onChange: (account: string | null) => void }) {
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

/** One number of the accounts with its name, and what it is about in a few words under it. */
export function Total({ label, value, negative, note }: { label: string; value: string; negative?: boolean; note?: string }) {
  return (
    <div className="rounded-card border border-line bg-surface p-4">
      <dt className="text-small font-semibold text-muted">{label}</dt>
      <dd className={cx('mt-1 break-words font-display text-headline font-bold leading-tight', negative && 'text-danger')}>{value}</dd>
      {note && <dd className="mt-1 text-caption text-muted">{note}</dd>}
    </div>
  )
}

/** An entry in one or two lines: the day, what it is, who was paid, and the amount. */
export function EntryLine({ entry, parts }: { entry: Pick<Entry, 'date' | 'description' | 'supplier' | 'account' | 'kind' | 'amountCents'>; parts?: boolean }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <span className="w-12 flex-none text-small text-muted">{shortDate(entry.date)}</span>
      <span className="min-w-0 flex-1 basis-40">
        <b className="block break-words font-semibold">{entry.description}</b>
        <span className="flex flex-wrap items-center gap-2 text-caption text-muted">
          {parts && <Tag>{accountLabel(entry.account)}</Tag>}
          {entry.supplier && <span>{entry.supplier}</span>}
        </span>
      </span>
      <span className="whitespace-nowrap font-semibold tabular-nums">{entry.kind === 'Expense' ? '− ' : '+ '}{formatCents(entry.amountCents)}</span>
    </div>
  )
}
