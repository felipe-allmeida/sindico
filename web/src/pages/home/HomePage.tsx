import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import {
  useBuildingProfile, useContract, useConversationSummary, useDashboard, useFinancePanel, useMyUnits, useNotices, useObligations, useReservations, useStatement,
  usePolls, useStatementBetween, useStatements, useSurveys, useTicketOverview, useTicketSummary, useTicketSummaryBetween, useTickets, useVisits,
} from '../../api/queries'
import { Permission, type DayRange } from '../../api/types'
import { features } from '../../app/features'
import { useCurrentUser } from '../../app/session/me'
import { Button } from '../../components/design-system/button/Button'
import { Column } from '../../components/design-system/column/Column'
import { Page } from '../../components/design-system/page/Page'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { customPeriod, PeriodFilter, usePeriod } from '../../components/design-system/period-filter/PeriodFilter'
import { Row } from '../../components/design-system/row/Row'
import { AccountsCard } from '../../components/features/home/AccountsCard'
import { answeredPercent, AssistantCard } from '../../components/features/home/AssistantCard'
import { averageFlow, balanceAt, cashLine, ledgerStart, statementDayOf, sumOf } from '../../components/features/home/cash'
import { CashCard } from '../../components/features/home/CashCard'
import { compactCents } from '../../components/features/home/home'
import { Kpi, KpiCell, KpiGrid } from '../../components/features/home/Kpi'
import { NoticesCard } from '../../components/features/home/NoticesCard'
import { ObligationsCard } from '../../components/features/home/ObligationsCard'
import { OpenPollsCard } from '../../components/features/home/OpenPollsCard'
import { OpenRequestsCard } from '../../components/features/home/OpenRequestsCard'
import { pendingAnchor, PendingCard } from '../../components/features/home/PendingCard'
import { pendingItems } from '../../components/features/home/pending'
import { customDays, daysLabel, homePeriods, periodOptions, presetDays, shiftDay, type HomePeriod } from '../../components/features/home/period'
import { RecentRequestsCard } from '../../components/features/home/RecentRequestsCard'
import { RequestResponseCard } from '../../components/features/home/RequestResponseCard'
import { SummaryCard } from '../../components/features/home/SummaryCard'
import { monthSummary, monthWord, sinceLabel } from '../../components/features/home/summary'
import { SurveyInvitationCard } from '../../components/features/home/SurveyInvitationCard'
import { UpcomingCard } from '../../components/features/home/UpcomingCard'
import { upcomingItems } from '../../components/features/home/upcoming'
import { VisitsCard } from '../../components/features/home/VisitsCard'
import { currentMonth, shiftMonth, shortDate, todayISO } from '../../lib/dates'
import { greetingName, kindLabel, unitLabel } from '../../lib/labels'

/** The team sees how the building goes in a period and what waits for it; everyone else sees their own requests and bookings. */
export function HomePage(): ReactElement {
  const me = useCurrentUser()
  return me.can(Permission.TicketsHandle) ? <TeamHome /> : <ResidentHome />
}

/** How many months after the current one the projection of the cash goes, by the period chosen. */
const monthsAhead: Partial<Record<HomePeriod | typeof customPeriod, number>> = { '3m': 1, year: 3 }

/** Where each block sits on a wide screen; on a phone they come one under the other, what is to resolve first. */
const areas = (cash: boolean, summary: boolean) => [
  cash ? '"cash assistant"' : '"assistant assistant"', '"open open"', '"pending upcoming"', ...(summary ? ['"summary summary"'] : []),
].join(' ')

function TeamHome(): ReactElement {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const today = todayISO()
  const month = currentMonth()
  const period = usePeriod(homePeriods, homePeriods[0])
  const range = period.value === customPeriod ? customDays(period.range ?? presetDays('month', today), today) : presetDays(period.value, today)
  const reachesToday = range.to === today
  const monthDays = presetDays('month', today)
  const accounts = features.accounts && me.can(Permission.FinanceRead)
  const reads = me.can(Permission.BuildingRead)
  const decides = me.can(Permission.BuildingWrite)

  // What follows the period chosen.
  const summary = useTicketSummaryBetween(range)
  const conversations = useConversationSummary(range)
  const statement = useStatementBetween(range, accounts)
  // What always shows the present.
  const tickets = useTickets('')
  const overview = useTicketOverview()
  const waiting = useConversationSummary()
  const reservations = useReservations()
  const obligations = useObligations(reads)
  const profile = useBuildingProfile(decides)
  const polls = usePolls(reads)
  const contract = useContract()
  const dashboard = useDashboard(me.can(Permission.UnitsRead))
  // What the summary of the current month asks for.
  const monthTickets = useTicketSummaryBetween(monthDays)
  const monthChat = useConversationSummary(monthDays)
  const monthOverview = useTicketOverview(monthDays)
  const overviewBefore = useTicketOverview(presetDays('previous', today))
  const monthStatement = useStatementBetween(monthDays, accounts)
  const closedMonths = [-3, -2, -1].map((by) => shiftMonth(month, by))
  const closed = useStatements(closedMonths, accounts)

  // The balance of a day comes from the last statements and the entries between them and the day.
  const panel = useFinancePanel(accounts)
  const positions = panel.data?.accounts ?? []
  const ledgerOf = (days: DayRange) => {
    const from = ledgerStart(positions, days)
    return { days: { from, to: today }, fits: customDays({ from, to: today }, today).from === from }
  }
  const [periodLedger, currentLedger] = [ledgerOf(range), ledgerOf(monthDays)]
  const ledger = useStatementBetween(periodLedger.days, accounts && panel.isSuccess && periodLedger.fits)
  const monthLedger = useStatementBetween(currentLedger.days, accounts && panel.isSuccess && currentLedger.fits)

  const balanceNow = sumOf(positions.map((p) => p.balanceCents))
  const late = sumOf(positions.map((p) => p.delinquencyCents))
  const statementDay = statementDayOf(positions)
  const average = averageFlow(closed.map(({ data }) => data))
  const dayBefore = shiftDay(range.from, -1)
  const balance = reachesToday || !ledger.data ? balanceNow : balanceAt(positions, ledger.data.entries, range.to)
  const balanceBefore = ledger.data ? balanceAt(positions, ledger.data.entries, dayBefore) : null
  const line = ledger.data
    ? cashLine({ positions, entries: ledger.data.entries, range, today, average, monthSoFar: monthStatement.data ?? null, monthsAhead: monthsAhead[period.value] ?? 0 })
    : null

  const receiptsPromised = accounts && contract.data?.receiptsEnabled
  const items = pendingItems({
    tickets: tickets.data,
    overview: overview.data,
    reservations: decides ? reservations.data : undefined,
    obligations: obligations.data?.items,
    custom: contract.data?.custom,
    statement: receiptsPromised && me.can(Permission.FinanceWrite) ? monthStatement.data : undefined,
    conversations: waiting.data,
    unitsWithoutResident: dashboard.data?.unitsWithoutResident,
    profileMissing: decides && profile.data?.onboarded === false,
    noUnits: dashboard.data?.units === 0 && me.can(Permission.UnitsWrite),
  })
  const urgent = items.filter((item) => item.urgent).length
  const upcoming = upcomingItems({ reservations: reservations.data, polls: polls.data, obligations: obligations.data?.items }, today)
  const answers = monthSummary({
    month,
    balance: balanceNow !== null && statementDay ? { cents: balanceNow, beforeCents: monthLedger.data ? balanceAt(positions, monthLedger.data.entries, shiftDay(monthDays.from, -1)) : null, day: statementDay } : undefined,
    flow: monthStatement.data,
    late: late !== null && monthStatement.data
      ? { cents: late, feesCents: monthStatement.data.entries.filter((e) => !e.voided && e.category === 'Fees').reduce((sum, e) => sum + e.amountCents, 0) }
      : undefined,
    closed: [closed[1]?.data, closed[2]?.data],
    conversations: monthChat.data,
    tickets: monthTickets.data,
    overview: monthOverview.data,
    overviewBefore: overviewBefore.data,
  })

  const chat = conversations.data
  const percent = chat ? answeredPercent(chat) : null
  const percentBefore = chat?.previous ? answeredPercent(chat.previous) : null
  const place = (area: string, phone: number) => ({ gridArea: { md: area }, order: { xs: phone, md: 0 }, minWidth: 0, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)' })

  return (
    <Page>
      <PageHeader title={t('Home')}
        description={<><Box component="span" sx={{ display: { xs: 'none', md: 'inline' } }}>{me.condoName} · </Box>{daysLabel(range)}</>}>
        <PeriodFilter options={periodOptions(today)} {...period} />
      </PageHeader>

      {items.length > 0 && (
        <Box sx={{ display: { xs: 'none', md: 'flex' }, alignItems: 'center', justifyContent: 'space-between', gap: 2, px: 2, py: 1.25, borderRadius: 1.5, border: 1, borderColor: 'divider', borderLeft: 3, borderLeftColor: urgent > 0 ? 'error.main' : 'warning.main', bgcolor: 'background.paper' }}>
          <Typography>
            <Box component="b" sx={{ fontWeight: 600 }}>{t('{{count}} items to resolve', { count: items.length })}</Box>
            {urgent > 0 && `, ${t('{{count}} urgent', { count: urgent })}`}
          </Typography>
          <Link href={`#${pendingAnchor}`} sx={{ fontWeight: 600 }}>{t('See the list')}</Link>
        </Box>
      )}

      <KpiGrid>
        {accounts && balance !== null && (
          <KpiCell>
            <Kpi to="/accounts/panel" label={reachesToday ? t('Current balance') : t('Balance on {{date}}', { date: shortDate(range.to) })} value={compactCents(balance)}
              context={balanceBefore !== null ? sinceLabel(balance, balanceBefore, dayBefore) : statementDay ? t('statement up to {{date}}', { date: shortDate(statementDay) }) : undefined} />
          </KpiCell>
        )}
        {accounts && late !== null && (
          <KpiCell><Kpi to="/accounts/panel" label={t('Late fees owed')} value={compactCents(late)} context={t('in the last statement')} /></KpiCell>
        )}
        <KpiCell>
          <Kpi to="/conversations" label={t('Answered by the assistant')}
            value={!chat ? '—' : percent === null ? t('No ask yet') : t('{{done}} of {{count}}', { done: chat.answered, count: chat.asks })}
            strong={percent === null ? undefined : `${percent}% ${t('without the team')}${percentBefore === null ? '' : ','}`}
            context={percent === null || percentBefore === null ? undefined : t('before {{percent}}%', { percent: percentBefore })} />
        </KpiCell>
        <KpiCell>
          <Kpi to="/tickets" label={t('Requests received')} value={summary.data ? String(summary.data.opened) : '—'}
            context={summary.data?.previous ? t('{{count}} in the period before', { count: summary.data.previous.opened }) : undefined} />
        </KpiCell>
      </KpiGrid>

      <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' }, gridTemplateAreas: { md: areas(accounts, answers.length > 0) } }}>
        {accounts && <Box sx={place('cash', 2)}><CashCard flow={statement.data} line={line} /></Box>}
        <Box sx={place('assistant', 3)}><AssistantCard summary={chat} /></Box>
        <Box sx={place('open', 4)}><OpenRequestsCard tickets={tickets.data ?? []} range={range} /></Box>
        <Box sx={place('pending', 1)}><PendingCard items={items} pending={tickets.isPending || obligations.isPending} /></Box>
        <Box sx={place('upcoming', 5)}><UpcomingCard items={upcoming} /></Box>
        {answers.length > 0 && <Box sx={place('summary', 6)}><SummaryCard month={monthWord(month)} answers={answers} /></Box>}
      </Box>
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
