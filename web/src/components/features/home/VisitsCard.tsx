import type { Visits } from '../../../api/types'
import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import { useTranslation } from 'react-i18next'
import { Card } from '../../design-system/card/Card'
import { Ring } from '../../design-system/ring/Ring'
import { toneSx } from '../../design-system/status-tag/StatusTag'
import { VisitsLine } from '../service/VisitsLine'
import { visitsTitle } from '../../../lib/report'
import { weekLabel, weekStateLabel, weekTone } from '../../../lib/labels'
import { ringRow, ringText, bare } from './home'

type VisitsCardProps = {
  visits: Visits
}

export function VisitsCard({ visits }: VisitsCardProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Card title={visitsTitle(visits.required, visits.period)}
      action={{ label: t('See visits'), to: '/visits' }}>
      <Box sx={ringRow}>
        <Ring percent={visits.keptPercent} />
        <Box sx={ringText}><VisitsLine visits={visits} /></Box>
      </Box>
      <Box component="ul" aria-label={t('Weeks of the month')} sx={{ ...bare, mt: 1.5, display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
        {visits.weeks.map((week) => (
          <Box component="li" key={week.start} sx={[{ borderRadius: 1, px: 1.25, py: 0.5, typography: 'caption' }, toneSx[weekTone(week.state)] as object]}>
            <Box component="span" sx={{ fontVariantNumeric: 'tabular-nums' }}>{weekLabel(week)}</Box> · <Box component="b" sx={{ fontWeight: 600 }}>{weekStateLabel(week.state)}</Box>
          </Box>
        ))}
      </Box>
    </Card>
  )
}
