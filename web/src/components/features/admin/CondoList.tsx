import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import type { AdminCondo } from '../../../api/types'
import { Button } from '../../design-system/button/Button'
import { Card } from '../../design-system/card/Card'
import { fullDate } from '../../../lib/dates'
import { formatCents } from '../../../lib/money'

/** A number counted in a building, large under its name. */
const countSx = { fontWeight: 700, lineHeight: 1.25 } as const

type CondoListProps = {
  condos: AdminCondo[]
  open: (condo: AdminCondo) => Promise<void>
  entering: boolean
}

export function CondoList({ condos, open, entering }: CondoListProps): ReactElement {
  const { t } = useTranslation()

  if (condos.length === 0) {
    return <Card><Typography sx={{ color: 'text.secondary' }}>{t('No building yet. Create the first one.')}</Typography></Card>
  }

  return (
    <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      {condos.map((condo) => (
        <Box component="li" key={condo.id} sx={{
          display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 3, rowGap: 1.5,
          borderRadius: 2, border: 1, borderColor: 'divider', bgcolor: 'background.paper', p: 2.5,
        }}>
          <Box sx={{ minWidth: 220, flex: 1 }}>
            <Typography variant="heading" component="h2" noWrap sx={{ lineHeight: 1.25 }}>{condo.name}</Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              {condo.managers.length > 0 ? t('Manager: {{names}}', { names: condo.managers.join(', ') }) : t('No manager')}
              {' · '}{t('since {{date}}', { date: fullDate(condo.createdAt.slice(0, 10)) })}
            </Typography>
          </Box>
          <Box component="dl" sx={{ m: 0, display: 'flex', flexWrap: 'wrap', columnGap: 3, rowGap: 1, typography: 'body2' }}>
            <div>
              <Box component="dt" sx={{ color: 'text.secondary' }}>{t('Units')}</Box>
              <Typography component="dd" variant="heading" sx={countSx}>{condo.units}</Typography>
            </div>
            <div>
              <Box component="dt" sx={{ color: 'text.secondary' }}>{t('People')}</Box>
              <Typography component="dd" variant="heading" sx={countSx}>{condo.people}</Typography>
            </div>
            <div>
              <Box component="dt" sx={{ color: 'text.secondary' }}>{t('AI this month')}</Box>
              <Typography component="dd" variant="heading" sx={countSx}>{formatCents(condo.aiSpentThisMonth * 100)}</Typography>
            </div>
            <div>
              <Box component="dt" sx={{ color: 'text.secondary' }}>{t('Per question answered')}</Box>
              <Typography component="dd" variant="heading" sx={countSx}>{condo.aiCostPerAnswer === null ? '—' : formatCents(condo.aiCostPerAnswer * 100)}</Typography>
            </div>
          </Box>
          <Button variant="outlined" color="inherit" disabled={entering} onClick={() => open(condo)} aria-label={t('Enter {{name}}', { name: condo.name })}>
            {t('Enter')}
          </Button>
        </Box>
      ))}
    </Box>
  )
}
