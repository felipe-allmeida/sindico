import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import MuiLink from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import { Link as RouterLink } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Card } from '../../design-system/card/Card'
import { whenLabel } from '../../../lib/dates'
import type { BuildingEvent, EventKind } from '../../../lib/timeline'
import { bare, twoLines } from './home'

/** Good news in green; what is only information in the colour of the site. */
const eventDot: Record<EventKind, string> = { notice: 'primary.main', visit: 'success.main', opened: 'primary.main', answered: 'success.main', resolved: 'success.main' }

type RecentEventsCardProps = {
  events: BuildingEvent[]
}

export function RecentEventsCard({ events }: RecentEventsCardProps): ReactElement {
  const { t } = useTranslation()
  const eventText = (event: BuildingEvent) => {
      switch (event.kind) {
        case 'notice': return t('Notice: {{title}}', { title: event.subject })
        case 'visit': return t('Visit recorded: {{notes}}', { notes: event.subject })
        case 'opened': return t('Request opened: {{subject}}', { subject: event.subject })
        case 'answered': return t('Request answered: {{subject}}', { subject: event.subject })
        case 'resolved': return t('Request resolved: {{subject}}', { subject: event.subject })
      }
    }

  return (
    <Card title={t('Latest events')}>
      <Box component="ol" sx={{ ...bare, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        {events.map((event) => (
          <Box component="li" key={event.key} sx={{ display: 'flex', gap: 1.5 }}>
            <Box component="span" aria-hidden sx={{ mt: 0.75, width: 10, height: 10, flex: 'none', borderRadius: '50%', bgcolor: eventDot[event.kind] }} />
            <MuiLink component={RouterLink} to={event.to} underline="hover" sx={{ minWidth: 0 }}>
              <Box component="span" sx={twoLines}>{eventText(event)}</Box>
              <Typography component="span" variant="caption" sx={{ display: 'block', color: 'text.secondary' }}>{whenLabel(event.at)}</Typography>
            </MuiLink>
          </Box>
        ))}
      </Box>
    </Card>
  )
}
