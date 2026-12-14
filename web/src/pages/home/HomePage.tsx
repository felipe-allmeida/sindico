import { Row } from '../../components/design-system/row/Row'
import { Column } from '../../components/design-system/column/Column'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useTranslation } from 'react-i18next'
import { useDashboard, useMyUnits, useNotices, useObligations, useStatement, useSurveys, useTicketSummary, useTickets, useVisits } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission } from '../../api/types'
import { features } from '../../app/features'
import { useCurrentUser } from '../../app/session/me'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Loading } from '../../components/design-system/loading/Loading'
import { Page } from '../../components/design-system/page/Page'
import { longToday } from '../../lib/dates'
import { ServicePanel } from '../../components/features/service/ServicePanel'
import { recentEvents } from '../../lib/timeline'
import { greetingName } from '../../lib/labels'
import { SurveyInvitationCard } from '../../components/features/home/SurveyInvitationCard'
import { NoticesCard } from '../../components/features/home/NoticesCard'
import { UnitCounts } from '../../components/features/home/UnitCounts'
import { StartWithUnitsCard } from '../../components/features/home/StartWithUnitsCard'
import { RequestResponseCard } from '../../components/features/home/RequestResponseCard'
import { AccountsCard } from '../../components/features/home/AccountsCard'
import { VisitsCard } from '../../components/features/home/VisitsCard'
import { ObligationsCard } from '../../components/features/home/ObligationsCard'
import { RecentRequestsCard } from '../../components/features/home/RecentRequestsCard'
import { RecentEventsCard } from '../../components/features/home/RecentEventsCard'
import { MyUnitsCard } from '../../components/features/home/MyUnitsCard'

const eventsShown = 6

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

  return (
    <Page>
      <Box component="header" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 2, rowGap: 0.5 }}>
        <Typography variant="display" component="h1" sx={{ lineHeight: 1.25 }}>{t('Hello, {{name}}', { name: greetingName(me.name) })}</Typography>
        <Typography sx={{ color: 'text.secondary' }}>{longToday()}</Typography>
      </Box>

      {toAnswer && <SurveyInvitationCard toAnswer={toAnswer} />}

      {notices.data && notices.data.length > 0 && (
        <NoticesCard notices={notices.data} />
      )}

      {me.can(Permission.TicketsHandle) && <ServicePanel />}

      {manages && dashboard.isPending && <Loading />}
      {dashboard.isError && <ErrorNote>{errorMessage(dashboard.error)}</ErrorNote>}
      {dashboard.data && <UnitCounts dashboard={dashboard.data} />}
      {dashboard.data?.units === 0 && me.can(Permission.UnitsWrite) && <StartWithUnitsCard />}

      {/* The cards share the row evenly, so a part switched off never leaves an empty column. */}
      <Row spacing={1.5} autoColumns={{ minWidth: 340 }}>
        {summary.data && <Column stretch><RequestResponseCard summary={summary.data} /></Column>}
        {statement.data && <Column stretch><AccountsCard statement={statement.data} /></Column>}
        {visits.data && <Column stretch><VisitsCard visits={visits.data} /></Column>}
        {obligations.data && <Column stretch><ObligationsCard obligations={obligations.data} /></Column>}
      </Row>

      <Row spacing={1.5}>
        {tickets.data && (
          <Column xl={events.length > 0 ? 8 : 12} stretch>
            <RecentRequestsCard team={me.can(Permission.TicketsHandle)} tickets={tickets.data} />
          </Column>
        )}
        {events.length > 0 && (
          <Column xl={tickets.data ? 4 : 12} stretch>
            <RecentEventsCard events={events} />
          </Column>
        )}
      </Row>

      <MyUnitsCard units={mine.data} pending={mine.isPending} failed={mine.isError} error={mine.error} />
    </Page>
  )
}
