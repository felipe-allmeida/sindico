import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import {
  useBuildingProfile, useContract, useConversationSummary, useDashboard, useMyUnits, useNotices, useObligations, useReservations, useStatement,
  usePolls, useStatements, useSurveys, useTicketOverview, useTicketSummary, useTickets, useVisits,
} from '../../api/queries'
import { Permission } from '../../api/types'
import { features } from '../../app/features'
import { useCurrentUser } from '../../app/session/me'
import { Button } from '../../components/design-system/button/Button'
import { Column } from '../../components/design-system/column/Column'
import { Page } from '../../components/design-system/page/Page'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { Row } from '../../components/design-system/row/Row'
import { shortMonth } from '../../components/features/accounts/period'
import { AccountsCard } from '../../components/features/home/AccountsCard'
import { BalanceKpi, LateFeesKpi } from '../../components/features/home/BalanceKpis'
import { DashboardChart } from '../../components/features/home/DashboardChart'
import { changeOf, compactCents, weeklyTickets } from '../../components/features/home/home'
import { Kpi, KpiCell, KpiGrid } from '../../components/features/home/Kpi'
import { NoticesCard } from '../../components/features/home/NoticesCard'
import { OnboardingCard } from '../../components/features/home/OnboardingCard'
import { ObligationsCard } from '../../components/features/home/ObligationsCard'
import { OpenPollsCard } from '../../components/features/home/OpenPollsCard'
import { PendingCard } from '../../components/features/home/PendingCard'
import { pendingItems } from '../../components/features/home/pending'
import { RecentRequestsCard } from '../../components/features/home/RecentRequestsCard'
import { RequestResponseCard } from '../../components/features/home/RequestResponseCard'
import { StartWithUnitsCard } from '../../components/features/home/StartWithUnitsCard'
import { SummaryCard } from '../../components/features/home/SummaryCard'
import { buildingSummary } from '../../components/features/home/summary'
import { SurveyInvitationCard } from '../../components/features/home/SurveyInvitationCard'
import { VisitsCard } from '../../components/features/home/VisitsCard'
import { currentMonth, monthName, shiftMonth, shortDate, todayISO } from '../../lib/dates'
import { greetingName, kindLabel, unitLabel } from '../../lib/labels'

/** The months of the chart of income and expenses, the current one last. */
const monthsShown = 6

/** The team sees what waits for it and how the building goes; everyone else sees their own requests and bookings. */
export function HomePage(): ReactElement {
  const me = useCurrentUser()
  return me.can(Permission.TicketsHandle) ? <TeamHome /> : <ResidentHome />
}

function TeamHome(): ReactElement {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const month = currentMonth()
  const accounts = features.accounts && me.can(Permission.FinanceRead)
  const reads = me.can(Permission.BuildingRead)
  const decides = me.can(Permission.BuildingWrite)
  const tickets = useTickets('')
  const summary = useTicketSummary()
  const previous = useTicketSummary(shiftMonth(month, -1))
  const overview = useTicketOverview()
  const conversations = useConversationSummary()
  const reservations = useReservations()
  const obligations = useObligations(reads)
  const profile = useBuildingProfile(decides)
  const polls = usePolls(reads)
  const openPolls = (polls.data ?? []).filter((p) => p.isOpen)
  const contract = useContract()
  const dashboard = useDashboard(me.can(Permission.UnitsRead))
  const months = Array.from({ length: monthsShown }, (_, i) => shiftMonth(month, i - monthsShown + 1))
  const statements = useStatements(months, accounts)
  const [before, current] = [statements[monthsShown - 2]?.data, statements[monthsShown - 1]?.data]

  const receiptsPromised = accounts && contract.data?.receiptsEnabled
  const items = pendingItems({
    tickets: tickets.data,
    overview: overview.data,
    reservations: decides ? reservations.data : undefined,
    obligations: obligations.data?.items,
    custom: contract.data?.custom,
    statement: receiptsPromised && me.can(Permission.FinanceWrite) ? current : undefined,
    conversations: conversations.data,
    unitsWithoutResident: dashboard.data?.unitsWithoutResident,
  })
  const lines = buildingSummary({
    tickets: tickets.data, overview: overview.data, conversations: conversations.data, obligations: obligations.data,
    statement: current, previousStatement: before,
  })

  const waiting = tickets.data?.filter((ticket) => ticket.status === 'Open').length
  const percent = (value: number | null | undefined) => (value == null ? '—' : `${value}%`)
  const upcoming = (reservations.data ?? []).filter((r) => r.status === 'Pending' || r.status === 'Confirmed')
  const toApprove = upcoming.filter((r) => r.status === 'Pending').length
  const weeks = weeklyTickets(tickets.data ?? [])
  const monthlyStatements = statements.every(({ data }) => data)
    ? statements.map(({ data }, index) => ({ month: months[index]!, statement: data! }))
    : null
  const kept = obligations.data ? obligations.data.open - obligations.data.overdue - obligations.data.dueSoon - obligations.data.pending : 0

  return (
    <Page>
      <PageHeader title={t('Home')}
        description={t('{{condo}} · {{month}}, compared with {{previous}}', { condo: me.condoName, month: monthName(month), previous: monthName(shiftMonth(month, -1)) })} />

      {decides && profile.data?.onboarded === false && <OnboardingCard profile={profile.data} />}
      {dashboard.data?.units === 0 && me.can(Permission.UnitsWrite) && <StartWithUnitsCard />}

      <KpiGrid>
        {accounts && <BalanceKpi />}
        <KpiCell>
          <Kpi to="/tickets" label={t('Requests opened this month')} value={summary.data ? String(summary.data.opened) : '—'}
            change={changeOf(summary.data?.opened, previous.data?.opened, 'down')}
            context={waiting === undefined ? undefined : t('{{count}} without an answer', { count: waiting })} />
        </KpiCell>
        <KpiCell>
          <Kpi to="/commitments?tab=contract" label={t('Answered within the deadline')} value={percent(summary.data?.onTimePercent)}
            change={changeOf(summary.data?.onTimePercent, previous.data?.onTimePercent, 'up', ` ${t('pts')}`)}
            context={summary.data ? t('within {{hours}} business hours', { hours: summary.data.targetHours }) : undefined} />
        </KpiCell>
        {accounts && <LateFeesKpi />}
        <KpiCell>
          <Kpi to="/reservations" label={t('Bookings ahead')} value={reservations.data ? String(upcoming.length) : '—'}
            context={decides && toApprove > 0 ? t('{{count}} to approve', { count: toApprove }) : undefined} />
        </KpiCell>
        {obligations.data && obligations.data.open > 0 && (
          <KpiCell>
            <Kpi to="/commitments?tab=deadlines" label={t('Obligations up to date')} value={t('{{done}} of {{count}}', { done: kept, count: obligations.data.open })}
              context={t('{{count}} need attention', { count: obligations.data.overdue + obligations.data.dueSoon + obligations.data.pending })} />
          </KpiCell>
        )}
      </KpiGrid>

      {openPolls.length > 0 && <OpenPollsCard polls={openPolls} team />}

      <Row spacing={1.5} autoColumns={{ minWidth: 420 }}>
        <Column stretch>
          <DashboardChart
            title={t('Requests per week')}
            action={{ label: t('See requests'), to: '/tickets' }}
            chart={{
              title: t('Opened and resolved in the last {{count}} weeks', { count: weeks.length }),
              categoryLabel: t('Week of'),
              series: [{ id: 'opened', label: t('Requests opened') }, { id: 'resolved', label: t('Requests resolved') }],
              data: weeks.map(({ week, opened, resolved }) => ({ category: shortDate(week), values: { opened, resolved } })),
            }}
          />
        </Column>
        {monthlyStatements && (
          <Column stretch>
            <DashboardChart
              title={t('Income and expenses')}
              action={{ label: t('Open accounts'), to: '/accounts' }}
              chart={{
                title: t('Last {{count}} months, in reais', { count: monthlyStatements.length }),
                categoryLabel: t('Month'),
                formatValue: (reais) => compactCents(reais * 100),
                series: [{ id: 'income', label: t('Income') }, { id: 'expense', label: t('Expenses') }],
                data: monthlyStatements.map(({ month, statement }) => ({
                  category: shortMonth(month),
                  values: { income: Math.round(statement.incomeCents / 100), expense: Math.round(statement.expenseCents / 100) },
                })),
              }}
            />
          </Column>
        )}
      </Row>

      <Row spacing={1.5} autoColumns={{ minWidth: 420 }}>
        <Column stretch><PendingCard items={items} pending={tickets.isPending || obligations.isPending} /></Column>
        {lines.length > 0 && <Column stretch><SummaryCard lines={lines} /></Column>}
      </Row>
    </Page>
  )
}

function ResidentHome(): ReactElement {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const reads = me.can(Permission.BuildingRead)
  const mine = useMyUnits()
  const summary = useTicketSummary()
  const statement = useStatement('', features.accounts && me.can(Permission.FinanceRead))
  const visits = useVisits('', features.visits && me.can(Permission.ServiceRead))
  const tickets = useTickets('')
  const notices = useNotices(reads)
  const obligations = useObligations(reads)
  const reservations = useReservations()
  const dashboard = useDashboard(me.can(Permission.UnitsRead))
  // The team is the one being evaluated, so only the others are invited to answer.
  const surveys = useSurveys(features.survey && me.can(Permission.ServiceRead) && !me.can(Permission.ServiceWrite))
  const toAnswer = surveys.data?.find((s) => s.closedAt === null && s.myScore === null)
  const polls = usePolls(reads)
  const openPolls = (polls.data ?? []).filter((p) => p.isOpen)

  const today = todayISO()
  const open = (tickets.data ?? []).filter((ticket) => ticket.status !== 'Resolved')
  const waitingTeam = open.filter((ticket) => ticket.status === 'Open').length
  const next = (reservations.data ?? []).find((r) => r.mine && r.date >= today && (r.status === 'Pending' || r.status === 'Confirmed'))
  const where = mine.data?.length ? mine.data.map((unit) => `${unitLabel(unit)} (${kindLabel(unit.kind)})`).join(', ') : null

  return (
    <Page>
      <Box component="header" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1.5 }}>
        <div>
          <Typography variant="display" component="h1">{t('Hello, {{name}}', { name: greetingName(me.name) })}</Typography>
          <Typography sx={{ color: 'text.secondary' }}>
            {where ? t('Unit {{unit}} · {{condo}}', { unit: where, condo: me.condoName }) : me.condoName}
          </Typography>
          {mine.data?.length === 0 && <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('You are not linked to a unit of this condo.')}</Typography>}
        </div>
        {me.can(Permission.TicketsOpen) && <Button variant="contained" to="/tickets">{t('Open request')}</Button>}
      </Box>

      {toAnswer && <SurveyInvitationCard toAnswer={toAnswer} />}
      {openPolls.length > 0 && <OpenPollsCard polls={openPolls} team={false} />}

      <Row spacing={1.5} autoColumns={{ minWidth: 150 }}>
        <Column stretch>
          <Kpi to="/tickets" label={t('My open requests')} value={tickets.data ? String(open.length) : '—'}
            context={tickets.data ? (waitingTeam > 0 ? t('{{count}} waiting for the team', { count: waitingTeam }) : t('All answered')) : undefined} />
        </Column>
        <Column stretch>
          <Kpi to="/reservations" label={t('My next booking')} value={next ? shortDate(next.date) : '—'}
            context={next ? `${next.areaName} · ${next.status === 'Pending' ? t('waiting for approval') : t('confirmed')}` : t('No booking ahead')} />
        </Column>
        {dashboard.data && (
          <Column stretch>
            <Kpi to="/units" label={t('Units without anyone linked')} value={String(dashboard.data.unitsWithoutResident)}
              context={t('of {{count}} units', { count: dashboard.data.units })} />
          </Column>
        )}
      </Row>

      <Row spacing={1.5} autoColumns={{ minWidth: 340 }}>
        {notices.data && notices.data.length > 0 && <Column stretch><NoticesCard notices={notices.data} /></Column>}
        {tickets.data && <Column stretch><RecentRequestsCard team={false} tickets={tickets.data} /></Column>}
      </Row>

      {/* The commitments everyone in the building sees; a part switched off never leaves an empty column. */}
      <Row spacing={1.5} autoColumns={{ minWidth: 340 }}>
        {summary.data && <Column stretch><RequestResponseCard summary={summary.data} /></Column>}
        {statement.data && <Column stretch><AccountsCard statement={statement.data} /></Column>}
        {visits.data && <Column stretch><VisitsCard visits={visits.data} /></Column>}
        {obligations.data && <Column stretch><ObligationsCard obligations={obligations.data} /></Column>}
      </Row>
    </Page>
  )
}
