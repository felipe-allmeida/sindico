import Box from '@mui/material/Box'
import MuiLink from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { Link as RouterLink } from 'react-router'
import { useTranslation } from 'react-i18next'
import type { Ticket } from '../../../api/types'
import { categoryLabel, ticketStatusLabel } from '../../../lib/labels'
import { ListItem } from '../../design-system/list-item/ListItem'
import { Tag } from '../../design-system/tag/Tag'
import { ResponseBadge } from './ResponseBadge'

export type TicketRowProps = {
  ticket: Ticket
  /** Who opened it and their units, for the team; empty for a resident, who sees only their own. */
  opener: string
}

/** One request in a list, which opens it. */
export function TicketRow({ ticket, opener }: TicketRowProps): ReactElement {
  const { t } = useTranslation()
  return (
    <ListItem>
      <MuiLink component={RouterLink} to={`/tickets/${ticket.id}`} underline="none"
        sx={{ mx: -1, display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 2, rowGap: 0.5, borderRadius: 1, px: 1, py: 0.5, '&:hover': { bgcolor: 'primary.soft' } }}>
        <Box component="span" sx={{ minWidth: 0, flex: '1 1 224px' }}>
          <Typography component="b" noWrap sx={{ display: 'block', fontWeight: 600 }}>{ticket.subject}</Typography>
          <Box component="span" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, typography: 'caption', color: 'text.secondary' }}>
            <span>{t('Protocol {{number}}', { number: ticket.number })}</span>
            <Tag>{categoryLabel(ticket.category)}</Tag>
            {opener && <span>{opener}</span>}
          </Box>
        </Box>
        <Typography component="span" variant="body2" sx={{ color: 'text.secondary' }}>{ticketStatusLabel(ticket.status)}</Typography>
        <ResponseBadge ticket={ticket} />
      </MuiLink>
    </ListItem>
  )
}
