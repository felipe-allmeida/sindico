import type { Ticket } from '../../../api/types'
import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import { useTranslation } from 'react-i18next'
import { Card } from '../../design-system/card/Card'
import { whenLabel } from '../../../lib/dates'
import { bare } from './ticket'
import { Step } from './Step'

type TicketTimelineCardProps = {
  ticket: Ticket
  resolved: boolean
}

export function TicketTimelineCard({ ticket, resolved }: TicketTimelineCardProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Card title={t('Timeline')}>
      <Box component="ol" sx={{ ...bare, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        <Step done label={t('Opened {{when}}', { when: whenLabel(ticket.openedAt) })} />
        <Step done={ticket.firstResponseAt !== null}
          label={ticket.firstResponseAt ? t('First answer {{when}}', { when: whenLabel(ticket.firstResponseAt) }) : t('Waiting for the first answer')} />
        <Step done={resolved}
          label={resolved && ticket.resolvedAt ? t('Closed {{when}}', { when: whenLabel(ticket.resolvedAt) }) : t('Not closed yet')} />
      </Box>
    </Card>
  )
}
