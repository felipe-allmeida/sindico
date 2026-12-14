import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { Link as RouterLink } from 'react-router'
import { useTranslation } from 'react-i18next'

type TileProps = {
  to: string
  value: number
  label: string
  hint?: string
}

export function Tile({ to, value, label, hint }: TileProps): ReactElement {
  const { t } = useTranslation()
  return (
    <Box component={RouterLink} to={to}
      sx={{ display: 'flex', flexDirection: 'column', borderRadius: 2, border: 1, borderColor: 'divider', bgcolor: 'background.paper', p: 2, color: 'inherit', textDecoration: 'none', '&:hover': { borderColor: 'primary.main' } }}>
      <Typography component="span" variant="headline" sx={{ fontWeight: 700, lineHeight: 1 }}>{value}</Typography>
      <Box component="span" sx={{ mt: 1, fontWeight: 600 }}>{label}</Box>
      {hint && value > 0 && <Typography component="span" variant="caption" sx={{ color: 'text.secondary' }}>{hint}</Typography>}
      <Typography component="span" variant="caption" sx={{ mt: 1, color: 'text.secondary' }}>{t('See list')} ›</Typography>
    </Box>
  )
}
