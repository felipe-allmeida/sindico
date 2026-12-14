import type { Ticket } from '../../../api/types'
import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import { useResolveTicket } from '../../../api/queries'
import { errorMessage } from '../../../api/client'
import { Button } from '../../design-system/button/Button'
import { Card } from '../../design-system/card/Card'
import { ErrorNote } from '../../design-system/error-note/ErrorNote'
import { ticketStatusLabel } from '../../../lib/labels'
import { ResponseBadge } from '../tickets/ResponseBadge'

type TicketStatusCardProps = {
  ticket: Ticket
  resolve: ReturnType<typeof useResolveTicket>
  resolved: boolean
  answering: boolean
}

export function TicketStatusCard({ ticket, resolve, resolved, answering }: TicketStatusCardProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Card title={t('Status')}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
        <Box component="span" sx={{ fontWeight: 600 }}>{ticketStatusLabel(ticket.status)}</Box>
        <ResponseBadge ticket={ticket} />
      </Box>
      {resolve.isError && <ErrorNote>{errorMessage(resolve.error)}</ErrorNote>}
      {!resolved && (
        <Box sx={{ mt: 1.5 }}><Button variant="contained" disabled={resolve.isPending} onClick={() => resolve.mutate()}>{t('Close the request')}</Button></Box>
      )}
      {resolved && answering && <Typography variant="body2" sx={{ mt: 1, color: 'text.secondary' }}>{t('Sending a message reopens the request.')}</Typography>}
    </Card>
  )
}
