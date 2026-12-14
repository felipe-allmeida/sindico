import CircularProgress from '@mui/material/CircularProgress'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'

export type LoadingProps = { label?: string }

/** Says that something is on its way. */
export function Loading({ label }: LoadingProps): ReactElement {
  const { t } = useTranslation()
  return (
    <Stack direction="row" spacing={1.5} role="status" sx={{ py: 3, alignItems: 'center', color: 'text.secondary' }}>
      <CircularProgress size={18} color="inherit" aria-hidden />
      <Typography>{label ?? t('Loading…')}</Typography>
    </Stack>
  )
}
