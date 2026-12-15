import Box from '@mui/material/Box'
import MuiLink from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { Link as RouterLink } from 'react-router'
import { useTranslation } from 'react-i18next'
import type { Ticket } from '../../../api/types'
import { whenLabel } from '../../../lib/dates'
import { categoryLabel, ticketStatusLabel } from '../../../lib/labels'
import { ListItem } from '../../design-system/list-item/ListItem'
import { ResponseBadge } from './ResponseBadge'

export type TicketRowProps = {
  ticket: Ticket
  /** Who opened it and their units, for the team; empty for a resident, who sees only their own. */
  opener: string
  /** The address that opens it, keeping the filter and the search of the list; by default the request alone. */
  to?: string
  /** The request open beside the list. */
  selected?: boolean
  /** Says the status in the row, when the list mixes requests of every status. */
  showStatus?: boolean
}

/** One request in a list, which opens it. */
export function TicketRow({ ticket, opener, to = `/tickets/${ticket.id}`, selected = false, showStatus = true }: TicketRowProps): ReactElement {
  const { t } = useTranslation()
  return (
    <ListItem>
      <MuiLink component={RouterLink} to={to} underline="none" aria-current={selected ? 'page' : undefined}
        sx={{
          mx: -1, px: 1, py: 0.5, borderRadius: 1, display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 1.5, rowGap: 0.5, color: 'text.primary',
          '&:hover': { bgcolor: 'primary.soft' }, '&[aria-current="page"]': { bgcolor: 'primary.soft' },
        }}>
        <Box component="span" sx={{ minWidth: 0, flex: '1 1 200px' }}>
          <Typography component="b" noWrap sx={{ display: 'block', fontWeight: 600 }}>{ticket.subject}</Typography>
          <Typography component="span" variant="caption" sx={{ display: 'block', color: 'text.secondary' }}>
            {[showStatus ? ticketStatusLabel(ticket.status) : '', t('Protocol {{number}}', { number: ticket.number }), categoryLabel(ticket.category), opener]
              .filter(Boolean).join(' · ')}
          </Typography>
        </Box>
        <Box component="span" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 1, rowGap: 0.5 }}>
          <Typography component="span" variant="caption" sx={{ color: 'text.secondary', whiteSpace: 'nowrap' }}>{whenLabel(ticket.openedAt)}</Typography>
          <ResponseBadge ticket={ticket} />
        </Box>
      </MuiLink>
    </ListItem>
  )
}
