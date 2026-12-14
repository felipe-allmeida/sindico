import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import { Card } from '../../design-system/card/Card'
import { formatCents } from '../../../lib/money'

type UnitPaymentsCardProps = {
  units: { count: number; cents: number }
}

export function UnitPaymentsCard({ units }: UnitPaymentsCardProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Card>
      <Typography sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 2, rowGap: 0.5 }}>
        <span><Box component="b" sx={{ fontWeight: 600 }}>{t('Payments of the units')}</Box> <Box component="span" sx={{ color: 'text.secondary' }}>{t('{{count}} payments in the month', { count: units.count })}</Box></span>
        <Box component="span" sx={{ fontWeight: 600 }}>{formatCents(units.cents)}</Box>
      </Typography>
      <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>{t('What each unit paid is shown only to who takes care of the accounts. Here it comes as one sum, already inside the income above.')}</Typography>
    </Card>
  )
}
