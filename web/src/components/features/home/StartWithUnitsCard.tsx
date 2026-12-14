import type { ReactElement } from 'react'
import MuiLink from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import { Link as RouterLink } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Card } from '../../design-system/card/Card'
import { stepLink } from './home'

export function StartWithUnitsCard(): ReactElement {
  const { t } = useTranslation()

  return (
    <Card title={t('Start with the units')}>
      <Typography sx={{ color: 'text.secondary' }}>{t('Register the apartments of the building, then the people of each one.')}</Typography>
      <MuiLink component={RouterLink} to="/units" sx={stepLink}>{t('Register units')}</MuiLink>
    </Card>
  )
}
