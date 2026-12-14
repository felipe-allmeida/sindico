import { Row } from '../../design-system/row/Row'
import { Column } from '../../design-system/column/Column'
import Box from '@mui/material/Box'
import MuiLink from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import type { Theme } from '@mui/material/styles'
import type { ReactNode, ReactElement } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useConversationSummary, useTicketOverview } from '../../../api/queries'
import { Card } from '../../design-system/card/Card'
import { List } from '../../design-system/list/List'
import { EmptyState } from '../../design-system/empty-state/EmptyState'
import { whenLabel } from '../../../lib/dates'
import { categoryLabel } from '../../../lib/labels'

function Rows({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <Box component="dl" sx={{ m: 0, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', columnGap: 2, rowGap: 0.75, typography: 'body2' }}>
      {rows.map(([label, value]) => (
        <Box key={label} sx={{ display: 'contents' }}>
          <Box component="dt" sx={{ color: 'text.secondary' }}>{label}</Box>
          <Box component="dd" sx={{ m: 0, textAlign: 'right', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{value}</Box>
        </Box>
      ))}
    </Box>
  )
}

/** A line of a list that opens the item, lit on hover. */
const rowLink = { mx: -1, display: 'block', borderRadius: 1, p: 1, '&:hover': { bgcolor: 'primary.soft' } }
const when = { display: 'block', color: 'text.secondary' }

/** What the team has to look at: how the assistant is used, what it could not answer and the requests that stay open. */
export function ServicePanel(): ReactElement {
  const { t } = useTranslation()
  const assistant = useConversationSummary()
  const requests = useTicketOverview()

  return (
    <Row spacing={1.5} autoColumns={{ minWidth: 340 }}>
      {assistant.data && (
        <Column stretch>
          <Card title={t('WhatsApp assistant, last {{count}} days', { count: assistant.data.days })}
            action={{ label: t('See conversations'), to: '/conversations' }}>
            <Rows rows={[
              [t('People who wrote'), assistant.data.people],
              [t('Messages received'), assistant.data.messages],
              [t('Questions answered without the team'), assistant.data.answered],
              [t('Questions with nothing registered'), assistant.data.noAnswer],
              [t('Messages that became a request'), assistant.data.requestsOpened],
            ]} />
          </Card>
        </Column>
      )}

      {assistant.data && (
        <Column stretch>
          <Card title={t('Questions without an answer')} action={{ label: t('Building information'), to: '/info' }}>
            {assistant.data.unanswered.length === 0 ? <EmptyState>{t('No question was left without an answer.')}</EmptyState> : (
              <>
                <List dividers>
                  {assistant.data.unanswered.map((q) => (
                    <li key={q.userId + q.at}>
                      <MuiLink component={Link} to={`/conversations/${q.userId}`} underline="none" sx={rowLink}>
                        <Box component="span" sx={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{q.text}</Box>
                        <Typography component="span" variant="caption" sx={when}>{whenLabel(q.at)}</Typography>
                      </MuiLink>
                    </li>
                  ))}
                </List>
                <Typography variant="caption" component="p" sx={{ mt: 1, color: 'text.secondary' }}>{t('Register the answer in the common areas or in a document and the assistant starts answering it.')}</Typography>
              </>
            )}
          </Card>
        </Column>
      )}

      {requests.data && (
        <Column stretch>
          <Card title={t('Requests open for more than {{count}} days', { count: requests.data.stalledDays })}
            action={{ label: t('See requests'), to: '/tickets' }}>
            {requests.data.stalled === 0 ? <EmptyState>{t('No request is waiting that long.')}</EmptyState> : (
              <>
                {/* A number in the font of the text, not of the headings. */}
                <Typography variant="headline" component="p"
                  sx={{ mb: 0.5, fontFamily: (theme: Theme) => theme.typography.fontFamily, fontWeight: 700, lineHeight: 1, color: 'warning.main', fontVariantNumeric: 'tabular-nums' }}>
                  {requests.data.stalled}
                </Typography>
                <List dividers>
                  {requests.data.oldest.map((ticket) => (
                    <li key={ticket.id}>
                      <MuiLink component={Link} to={`/tickets/${ticket.id}`} underline="none" sx={rowLink}>
                        <Typography component="span" noWrap sx={{ display: 'block', fontWeight: 600 }}>{ticket.subject}</Typography>
                        <Typography component="span" variant="caption" sx={when}>{t('Protocol {{number}}', { number: ticket.number })} · {t('opened {{when}}', { when: whenLabel(ticket.openedAt) })}</Typography>
                      </MuiLink>
                    </li>
                  ))}
                </List>
              </>
            )}
          </Card>
        </Column>
      )}

      {requests.data && (
        <Column stretch>
          <Card title={t('Requests by subject, last {{count}} days', { count: requests.data.days })}>
            {requests.data.opened === 0 ? <EmptyState>{t('No request was opened in the period.')}</EmptyState> : (
              <Rows rows={requests.data.byCategory.map((c) => [categoryLabel(c.category), c.count])} />
            )}
            <Typography variant="body2" sx={{ mt: 1.5, color: 'text.secondary' }}>
              {requests.data.averageResolutionHours === null
                ? t('No request was resolved in the period.')
                : t('{{resolved}} resolved, in {{hours}} hours on average from opening.', { resolved: requests.data.resolved, hours: requests.data.averageResolutionHours })}
            </Typography>
          </Card>
        </Column>
      )}
    </Row>
  )
}
