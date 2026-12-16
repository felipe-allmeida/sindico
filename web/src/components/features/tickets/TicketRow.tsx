import Box from '@mui/material/Box'
import MuiLink from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { Link as RouterLink } from 'react-router'
import { useTranslation } from 'react-i18next'
import type { Ticket } from '../../../api/types'
import { whenLabel } from '../../../lib/dates'
import { categoryLabel, ticketStatusLabel } from '../../../lib/labels'
import { StatusTag, type Tone } from '../../design-system/status-tag/StatusTag'
import { ago } from './ago'

export type TicketRowProps = {
  ticket: Ticket
  /** The units of the person who opened it, for the team; empty for a resident, who sees only their own. */
  place: string
  /** The team reads "without an answer"; the person who opened it, "waiting for an answer". */
  team?: boolean
  /** The address that opens it, keeping the filter and the search of the list; by default the request alone. */
  to?: string
  /** The request open beside the list. */
  selected?: boolean
  /** Says the status in the row, when the list mixes requests of every status and no tag already says it. */
  showStatus?: boolean
}

/**
 * One request in a list, in two lines, which opens it: the subject and how long ago it was opened; under them the unit
 * and the category, and, while nobody answered, a tag that turns from yellow to red once the deadline has passed. An
 * urgent request not yet resolved says so in a red tag of its own and a red line on its edge.
 */
export function TicketRow({ ticket, place, team = false, to = `/tickets/${ticket.id}`, selected = false, showStatus = false }: TicketRowProps): ReactElement {
  const { t } = useTranslation()
  const open = ticket.status !== 'Resolved'
  const flag: [Tone, string] | null = !open ? null
    : ticket.responseState === 'Overdue' ? ['bad', t('late')]
      : ticket.responseState === 'Running' ? ['wait', team ? t('without an answer') : t('waiting for an answer')]
        : null
  const urgent = open && ticket.urgent

  return (
    <Box component="li" sx={{ '& + &': { borderTop: 1, borderColor: 'divider' } }}>
      <MuiLink component={RouterLink} to={to} underline="none" aria-current={selected ? 'page' : undefined}
        sx={{
          display: 'flex', alignItems: 'center', gap: 1.5, minHeight: 56, px: 2, py: 1.25, color: 'text.primary',
          borderLeft: 3, borderColor: urgent ? 'error.main' : 'transparent',
          '&:hover, &[aria-current="page"]': { bgcolor: 'primary.soft' },
        }}>
        <Box component="span" sx={{ minWidth: 0, flex: 1 }}>
          <Typography component="b" noWrap sx={{ display: 'block', fontWeight: 600 }}>{ticket.subject}</Typography>
          <Typography component="span" variant="caption" noWrap sx={{ display: 'block', color: 'text.secondary' }}>
            {[showStatus && !flag ? ticketStatusLabel(ticket.status) : '', place, categoryLabel(ticket.category)].filter(Boolean).join(' · ')}
          </Typography>
        </Box>
        <Box component="span" sx={{ flex: 'none', display: 'grid', justifyItems: 'end', gap: 0.5 }}>
          <Typography component="span" variant="caption" title={whenLabel(ticket.openedAt)} sx={{ color: 'text.secondary', whiteSpace: 'nowrap' }}>
            {ago(ticket.openedAt)}
          </Typography>
          {urgent && <StatusTag tone="bad">{t('urgent')}</StatusTag>}
          {flag && <StatusTag tone={flag[0]}>{flag[1]}</StatusTag>}
        </Box>
      </MuiLink>
    </Box>
  )
}
