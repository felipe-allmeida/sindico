import type { Ticket } from '../../../api/types'
import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import { useTranslation } from 'react-i18next'
import { Card } from '../../design-system/card/Card'
import { Tag } from '../../design-system/tag/Tag'
import { whenLabel } from '../../../lib/dates'
import { categoryLabel } from '../../../lib/labels'
import { Opener } from './Opener'

type TicketDetailsCardProps = {
  ticket: Ticket
  mine: boolean
  answering: boolean
}

export function TicketDetailsCard({ ticket, mine, answering }: TicketDetailsCardProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Card title={t('Details')}>
      <Box component="dl" sx={{ m: 0, display: 'grid', gridTemplateColumns: '110px minmax(0, 1fr)', columnGap: 1.5, rowGap: 1, typography: 'body2' }}>
        <Box component="dt" sx={{ color: 'text.secondary' }}>{t('Protocol')}</Box>
        <Box component="dd" sx={{ m: 0 }}>{ticket.number}</Box>
        <Box component="dt" sx={{ color: 'text.secondary' }}>{t('Category')}</Box>
        <Box component="dd" sx={{ m: 0 }}><Tag>{categoryLabel(ticket.category)}</Tag></Box>
        <Box component="dt" sx={{ color: 'text.secondary' }}>{t('Opened by')}</Box>
        <Box component="dd" sx={{ m: 0 }}>{mine ? t('You') : answering ? <Opener userId={ticket.openedByUserId} /> : t('Person of the building')}</Box>
        {ticket.firstResponseAt === null && <>
          <Box component="dt" sx={{ color: 'text.secondary' }}>{t('Answer by')}</Box>
          <Box component="dd" sx={{ m: 0 }}>{whenLabel(ticket.responseDueAt)}</Box>
        </>}
      </Box>
    </Card>
  )
}
