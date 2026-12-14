import Box from '@mui/material/Box'
import MuiLink from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import { Link as RouterLink } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useDashboard, useMyUnits, useNotices, useObligations, useStatement, useSurveys, useTicketSummary, useTickets, useVisits } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission } from '../../api/types'
import { features } from '../../app/features'
import { useCurrentUser } from '../../app/session/me'
import { Card } from '../../components/design-system/card/Card'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Loading } from '../../components/design-system/loading/Loading'
import { Ring } from '../../components/design-system/ring/Ring'
import { toneSx } from '../../components/design-system/status-tag/StatusTag'
import { List } from '../../components/design-system/list/List'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { Page } from '../../components/design-system/page/Page'
import { currentMonth, longToday, monthName, monthYear, whenLabel } from '../../lib/dates'
import { ReceiptLine } from '../../components/features/finance/ReceiptLine'
import { ObligationsLine } from '../../components/features/building/ObligationsLine'
import { VisitsLine } from '../../components/features/service/VisitsLine'
import { ServicePanel } from '../../components/features/service/ServicePanel'
import { ResponseBadge } from '../../components/features/tickets/ResponseBadge'
import { recentEvents, type BuildingEvent, type EventKind } from '../../lib/timeline'
import { visitsTitle } from '../../lib/report'
import { greetingName, kindLabel, unitLabel, weekLabel, weekStateLabel, weekTone } from '../../lib/labels'

const eventsShown = 6
const requestsShown = 4
/** Good news in green; what is only information in the colour of the site. */
const eventDot: Record<EventKind, string> = { notice: 'primary.main', visit: 'success.main', opened: 'primary.main', answered: 'success.main', resolved: 'success.main' }
/** A list drawn without bullets or the space the browser gives it. */
const bare = { listStyle: 'none', m: 0, p: 0 } as const
/** Text cut after two lines. */
const twoLines = { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' } as const
/** A ring beside the words about it. */
const ringRow = { display: 'flex', alignItems: 'center', gap: 2 } as const
const ringText = { minWidth: 0, typography: 'body2' } as const
/** A strong link inside a card that leads to its next step. */
const stepLink = { mt: 1.5, display: 'inline-block', fontWeight: 600, color: 'primary.main', textUnderlineOffset: 4 } as const

export function HomePage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const manages = me.can(Permission.UnitsRead)
  const dashboard = useDashboard(manages)
  const mine = useMyUnits()
  const summary = useTicketSummary()
  const statement = useStatement('', features.accounts && me.can(Permission.FinanceRead))
  const visits = useVisits('', features.visits && me.can(Permission.ServiceRead))
  const tickets = useTickets('')
  const notices = useNotices(me.can(Permission.BuildingRead))
  const obligations = useObligations(me.can(Permission.BuildingRead))
  // The team is the one being evaluated, so only the others are invited to answer.
  const surveys = useSurveys(features.survey && me.can(Permission.ServiceRead) && !me.can(Permission.ServiceWrite))
  const toAnswer = surveys.data?.find((s) => s.closedAt === null && s.myScore === null)
  const events = recentEvents({ notices: notices.data, visits: visits.data?.items, tickets: tickets.data }, eventsShown)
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
    <Page>
      <Box component="header" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 2, rowGap: 0.5 }}>
        <Typography variant="display" component="h1" sx={{ lineHeight: 1.25 }}>{t('Hello, {{name}}', { name: greetingName(me.name) })}</Typography>
        <Typography sx={{ color: 'text.secondary' }}>{longToday()}</Typography>
      </Box>

      {toAnswer && (
        <Card title={t('Satisfaction survey open')} highlight>
          <Typography sx={{ color: 'text.secondary' }}>{t('"{{title}}" is waiting for your answer. It takes one minute.', { title: toAnswer.title })}</Typography>
          <MuiLink component={RouterLink} to="/survey" sx={stepLink}>{t('Answer the survey')}</MuiLink>
        </Card>
      )}

      {notices.data && notices.data.length > 0 && (
        <Card title={t('Notices')} action={{ label: t('See all notices'), to: '/notices' }}>
          <List dividers>
            {notices.data.slice(0, 3).map((notice) => (
              <Box component="li" key={notice.id} sx={{ py: 1.25, '&:first-of-type': { pt: 0 }, '&:last-of-type': { pb: 0 } }}>
                <Box component="b" sx={{ fontWeight: 600 }}>{notice.title}</Box>{' '}
                <Typography component="span" variant="caption" sx={{ color: 'text.secondary' }}>{whenLabel(notice.publishedAt)}</Typography>
                <Typography sx={{ ...twoLines, whiteSpace: 'pre-wrap', color: 'text.secondary' }}>{notice.body}</Typography>
              </Box>
            ))}
          </List>
        </Card>
      )}

      {me.can(Permission.TicketsHandle) && <ServicePanel />}

      {manages && dashboard.isPending && <Loading />}
      {dashboard.isError && <ErrorNote>{errorMessage(dashboard.error)}</ErrorNote>}
      {dashboard.data && (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(1, minmax(0, 1fr))', sm: 'repeat(3, minmax(0, 1fr))' }, gap: 1.5 }}>
          <Tile to="/units" value={dashboard.data.units} label={t('Units')} />
          <Tile to="/units" value={dashboard.data.unitsWithoutResident} label={t('Units without anyone linked')}
            hint={t('Nobody in these units can open a request yet.')} />
          <Tile to="/people" value={dashboard.data.residents} label={t('People linked to a unit')} />
        </Box>
      )}
      {dashboard.data?.units === 0 && me.can(Permission.UnitsWrite) && (
        <Card title={t('Start with the units')}>
          <Typography sx={{ color: 'text.secondary' }}>{t('Register the apartments of the building, then the people of each one.')}</Typography>
          <MuiLink component={RouterLink} to="/units" sx={stepLink}>{t('Register units')}</MuiLink>
        </Card>
      )}

      {/* The cards share the row evenly, so a part switched off never leaves an empty column. */}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: 1.5 }}>
      {summary.data && (() => {
        const { onTime, late, overdue, running, onTimePercent, targetHours } = summary.data
        const judged = onTime + late + overdue
        return (
          <Card title={t('Answers to requests in {{month}}', { month: monthYear(new Date().toISOString()) })}
            action={{ label: t('See requests'), to: '/tickets' }}>
            <Box sx={ringRow}>
            <Ring percent={onTimePercent} />
            <Box sx={ringText}>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              {judged === 0
                ? t('No request has reached the deadline this month yet.')
                : t('{{onTime}} of {{count}} requests answered within {{hours}} business hours.', { onTime, count: judged, hours: targetHours })}
            </Typography>
            {(overdue > 0 || running > 0) && (
              <Typography variant="body2" sx={{ mt: 0.5 }}>
                {overdue > 0 && <Box component="b" sx={{ fontWeight: 600, color: 'error.main' }}>{t('{{count}} late without an answer.', { count: overdue })} </Box>}
                {running > 0 && <Box component="span" sx={{ color: 'text.secondary' }}>{t('{{count}} waiting, still on time.', { count: running })}</Box>}
              </Typography>
            )}
            <Typography component="p" variant="caption" sx={{ mt: 1, color: 'text.secondary' }}>{t('Everyone in the building sees this number.')}</Typography>
            </Box>
            </Box>
          </Card>
        )
      })()}

      {statement.data && (
        <Card title={t('Accounts of {{month}}', { month: monthName(currentMonth()) })}
          action={{ label: t('See accounts'), to: '/accounts' }}>
          <Box sx={ringRow}>
            <Ring percent={statement.data.receiptPercent} />
            <Box sx={ringText}><ReceiptLine expenses={statement.data.expenses} withReceipt={statement.data.withReceipt} percent={statement.data.receiptPercent} /></Box>
          </Box>
        </Card>
      )}

      {visits.data && (
        <Card title={visitsTitle(visits.data.required, visits.data.period)}
          action={{ label: t('See visits'), to: '/visits' }}>
          <Box sx={ringRow}>
            <Ring percent={visits.data.keptPercent} />
            <Box sx={ringText}><VisitsLine visits={visits.data} /></Box>
          </Box>
          <Box component="ul" aria-label={t('Weeks of the month')} sx={{ ...bare, mt: 1.5, display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
            {visits.data.weeks.map((week) => (
              <Box component="li" key={week.start} sx={[{ borderRadius: 1, px: 1.25, py: 0.5, typography: 'caption' }, toneSx[weekTone(week.state)] as object]}>
                <Box component="span" sx={{ fontVariantNumeric: 'tabular-nums' }}>{weekLabel(week)}</Box> · <Box component="b" sx={{ fontWeight: 600 }}>{weekStateLabel(week.state)}</Box>
              </Box>
            ))}
          </Box>
        </Card>
      )}

      {obligations.data && (
        <Card title={t('Obligations of the building')}
          action={{ label: t('See obligations'), to: '/obligations' }}>
          <ObligationsLine open={obligations.data.open} overdue={obligations.data.overdue} dueSoon={obligations.data.dueSoon} />
        </Card>
      )}
      </Box>

      <Box sx={{
        display: 'grid', gap: 1.5,
        gridTemplateColumns: tickets.data && events.length > 0
          ? { xs: 'repeat(1, minmax(0, 1fr))', xl: 'minmax(0, 2fr) minmax(0, 1fr)' }
          : 'repeat(1, minmax(0, 1fr))',
      }}>
        {tickets.data && (
          <Card title={me.can(Permission.TicketsHandle) ? t('Requests') : t('My requests')}
            action={{ label: t('See requests'), to: '/tickets' }}>
            {tickets.data.length === 0 ? <EmptyState>{t('No requests yet.')}</EmptyState> : (
              <List dividers>
                {tickets.data.slice(0, requestsShown).map((ticket) => (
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
        )}
        {events.length > 0 && (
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
        )}
      </Box>

      <Card title={t('Your unit')}>
        {mine.isPending && <Loading />}
        {mine.isError && <ErrorNote>{errorMessage(mine.error)}</ErrorNote>}
        {mine.data?.length === 0 && <EmptyState>{t('You are not linked to a unit of this condo.')}</EmptyState>}
        {mine.data && mine.data.length > 0 && (
          <Box component="ul" sx={{ ...bare, display: 'flex', flexDirection: 'column', gap: 1 }}>
            {mine.data.map((unit) => (
              <Box component="li" key={unit.id} sx={{ display: 'flex', alignItems: 'baseline', gap: 1.5 }}>
                <Typography component="b" variant="heading" sx={{ fontWeight: 700 }}>{unitLabel(unit)}</Typography>
                <Typography component="span" sx={{ color: 'text.secondary' }}>{kindLabel(unit.kind)}</Typography>
              </Box>
            ))}
          </Box>
        )}
      </Card>
    </Page>
  )
}

function Tile({ to, value, label, hint }: { to: string; value: number; label: string; hint?: string }) {
  const { t } = useTranslation()
  return (
    <Box component={RouterLink} to={to}
      sx={{ display: 'flex', flexDirection: 'column', borderRadius: 2, border: 1, borderColor: 'divider', bgcolor: 'background.paper', p: 2, color: 'inherit', textDecoration: 'none', '&:hover': { borderColor: 'primary.main' } }}>
      <Typography component="span" variant="headline" sx={{ fontWeight: 700, lineHeight: 1 }}>{value}</Typography>
      <Box component="span" sx={{ mt: 1, fontWeight: 600 }}>{label}</Box>
      {hint && value > 0 && <Typography component="span" variant="caption" sx={{ color: 'text.secondary' }}>{hint}</Typography>}
      <Typography component="span" variant="caption" sx={{ mt: 1, color: 'text.secondary' }}>{t('See list')} ›</Typography>
    </Box>
  )
}
