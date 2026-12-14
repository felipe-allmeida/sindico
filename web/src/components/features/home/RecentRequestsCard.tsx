import type { Ticket } from '../../../api/types'
import type { ReactElement } from 'react'
import MuiLink from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import { Link as RouterLink } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Card } from '../../design-system/card/Card'
import { List } from '../../design-system/list/List'
import { EmptyState } from '../../design-system/empty-state/EmptyState'
import { ResponseBadge } from '../tickets/ResponseBadge'

const requestsShown = 4

type RecentRequestsCardProps = {
  team: boolean
  tickets: Ticket[]
}

export function RecentRequestsCard({ team, tickets }: RecentRequestsCardProps): ReactElement {
  const { t } = useTranslation()

  return (
    <Card title={team ? t('Requests') : t('My requests')}
      action={{ label: t('See requests'), to: '/tickets' }}>
      {tickets.length === 0 ? <EmptyState>{t('No requests yet.')}</EmptyState> : (
        <List dividers>
          {tickets.slice(0, requestsShown).map((ticket) => (
            <li key={ticket.id}>
              <MuiLink component={RouterLink} to={`/tickets/${ticket.id}`} underline="none"
                sx={{ mx: -1, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 2, rowGap: 0.5, borderRadius: 1, px: 1, py: 1.25, '&:hover': { bgcolor: 'primary.soft' } }}>
                <Typography component="span" noWrap sx={{ minWidth: 0, fontWeight: 600 }}>{ticket.subject}</Typography>
                <ResponseBadge ticket={ticket} />
              </MuiLink>
            </li>
          ))}
        </List>
      )}
    </Card>
  )
}
