import Box from '@mui/material/Box'
import type { ReactElement, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Segmented } from '../../design-system/segmented/Segmented'
import { Select } from '../../design-system/select/Select'
import { accountLabel } from '../../../lib/labels'
import { monthOptions, periodOptions, type Period } from './period'

/** The value of the account field that stands for every account the person reads. */
const all = 'all'

/** Fields side by side: two on a phone, up to four on a wide screen, never wider than a short name needs. */
export function FilterLine({ children }: { children: ReactNode }): ReactElement {
  return (
    <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 240px))' }, alignItems: 'end' }}>
      {children}
    </Box>
  )
}

type AccountFieldProps = {
  accounts: string[]
  /** `null` is every account and the empty text is the general one. */
  account: string | null
  onChange: (account: string | null) => void
}

/** One account or all of them. Shows nothing when the building has a single account. */
export function AccountField({ accounts, account, onChange }: AccountFieldProps): ReactElement | null {
  const { t } = useTranslation()
  if (accounts.length === 0) return null
  return (
    <Select id="accounts-account" label={t('Accounts')} value={account ?? all} onChange={(value) => onChange(value === all ? null : value)}
      options={[{ value: all, label: t('All accounts') }, ...['', ...accounts].map((option) => ({ value: option, label: accountLabel(option) }))]} />
  )
}

type PeriodFieldsProps = {
  period: Period
  onPeriod: (period: Period) => void
  from: string
  to: string
  onRange: (from: string, to: string) => void
  /** The periods side by side in one bar, where the screen has room for them; a list on a phone. */
  wide?: boolean
}

/** The months the screen adds up: a period of the list or, when the person chooses, the first and the last month. */
export function PeriodFields({ period, onPeriod, from, to, onRange, wide = false }: PeriodFieldsProps): ReactElement {
  const { t } = useTranslation()
  const months = monthOptions()
  return (
    <>
      {wide
        ? <Box sx={{ gridColumn: 'span 3', minWidth: 0 }}><Segmented label={t('Period')} value={period} onChange={onPeriod} options={periodOptions()} /></Box>
        : <Select id="accounts-period" label={t('Period')} value={period} onChange={(value) => onPeriod(value as Period)} options={periodOptions()} />}
      {period === 'custom' && (
        <>
          <Select id="accounts-from" label={t('From')} value={from} onChange={(value) => onRange(value, to)} options={months} />
          <Select id="accounts-to" label={t('To')} value={to} onChange={(value) => onRange(from, value)} options={months} />
        </>
      )}
    </>
  )
}
