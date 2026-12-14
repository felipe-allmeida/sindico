import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { accountLabel } from '../../../lib/labels'
import { chipSx } from './chips'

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
    <Box role="group" aria-label={t('Accounts')} sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
      {[null, '', ...accounts].map((option) => (
        <ButtonBase key={option ?? 'all'} type="button" aria-pressed={chosen === option} onClick={() => onChange(option)} sx={chipSx}>
          {option === null ? t('All accounts') : accountLabel(option)}
        </ButtonBase>
      ))}
    </Box>
  )
}
