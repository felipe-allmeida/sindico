import Box from '@mui/material/Box'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useContract, useObligations, useProcurements, useStatement, useSurveys, useTicketSummary, useVisits } from '../../../api/queries'
import { Permission, type Contract, type CustomCommitment } from '../../../api/types'
import { features, shownContract } from '../../../app/features'
import { useCurrentUser } from '../../../app/session/me'
import type { Tone } from '../../design-system/status-tag/StatusTag'
import { averageLabel } from '../../../lib/labels'
import { decidedIn, promises, visitsTitle } from '../../../lib/report'
import { ObligationsLine } from '../building/ObligationsLine'
import { ReceiptLine } from '../finance/ReceiptLine'
import { VisitsLine } from '../service/VisitsLine'

/** One commitment of the contract and how it stands in the month. */
export type CommitmentRow = {
  key: string
  name: string
  /** What was promised, in the words of the contract. */
  promise: string
  /** How much of the month's promise was delivered, from 0 to 100, when there is something to measure. */
  percent: number | null
  tone: Tone
  status: string
  /** What the number means, in a sentence. */
  detail: ReactNode
  link?: { to: string; label: string }
  /** A commitment the manager marks by hand. */
  custom?: CustomCommitment
  loading: boolean
}

/** A paragraph that takes the size of the text around it. */
const line = { m: 0 }

/** Every commitment the contract promises, measured in a month, with what the reader may see of each; nothing is asked while it is off. */
export function useCommitmentRows(month: string, enabled = true) {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const contract = useContract(month, enabled)
  const terms = contract.data && shownContract(contract.data)
  const summary = useTicketSummary(month, terms?.responseEnabled === true)
  const statement = useStatement(month, terms?.receiptsEnabled === true)
  const visits = useVisits(month, terms?.visitsEnabled === true)
  const building = me.can(Permission.BuildingRead)
  const obligations = useObligations(terms?.obligationsEnabled === true && building)
  const procurements = useProcurements(terms?.quotesEnabled === true && me.can(Permission.FinanceRead))
  const surveys = useSurveys(features.survey && enabled)
  const lastSurvey = surveys.data?.find((s) => s.closedAt !== null && s.result !== null)
  const said = new Map(terms ? promises(terms).map((p) => [p.key, p.text]) : [])

  const judged = (failures: number, count: number): Pick<CommitmentRow, 'tone' | 'status'> =>
    count === 0 ? { tone: 'off', status: t('Nothing to measure') } : failures === 0 ? { tone: 'good', status: t('Up to date') } : { tone: 'wait', status: t('Attention') }

  const rows: CommitmentRow[] = []
  if (terms?.responseEnabled) {
    const data = summary.data
    const count = data ? data.onTime + data.late + data.overdue : 0
    rows.push({
      key: 'response', name: t('Answer to requests'), promise: said.get('response') ?? '', percent: data?.onTimePercent ?? null, loading: summary.isPending,
      ...(data && data.overdue > 0 ? { tone: 'bad' as const, status: t('Late') } : judged(data ? data.late : 0, count)),
      link: { to: '/tickets', label: t('See requests') },
      detail: data && (
        <Box component="p" sx={[line, count === 0 && { color: 'text.secondary' }]}>
          {count === 0
            ? t('No request reached the deadline in this month.')
            : <Box component="b" sx={{ fontWeight: 600 }}>{t('{{onTime}} of {{count}} requests answered within {{hours}} business hours.', { onTime: data.onTime, count, hours: data.targetHours })}</Box>}
          {data.overdue > 0 && <Box component="b" sx={{ fontWeight: 600, color: 'error.main' }}> {t('{{count}} late without an answer.', { count: data.overdue })}</Box>}
        </Box>
      ),
    })
  }
  if (terms?.receiptsEnabled) {
    const data = statement.data
    rows.push({
      key: 'receipts', name: t('Receipts of the expenses'), promise: said.get('receipts') ?? '', percent: data?.receiptPercent ?? null, loading: statement.isPending,
      ...judged(data ? data.expenses - data.withReceipt : 0, data?.expenses ?? 0),
      link: { to: `/accounts?tab=entries&month=${month}`, label: t('See accounts') },
      detail: data && <ReceiptLine expenses={data.expenses} withReceipt={data.withReceipt} percent={data.receiptPercent} />,
    })
  }
  if (terms?.visitsEnabled) {
    const data = visits.data
    const monthly = data?.period === 'Month'
    rows.push({
      key: 'visits', name: visitsTitle(terms.visitsCount, terms.visitsPeriod), promise: said.get('visits') ?? '', percent: data?.keptPercent ?? null, loading: visits.isPending,
      ...judged(data?.missed ?? 0, data ? (monthly ? data.required : data.kept + data.missed) : 0),
      link: { to: `/visits?month=${month}`, label: t('See visits') },
      detail: data && <VisitsLine visits={data} />,
    })
  }
  if (terms?.quotesEnabled && me.can(Permission.FinanceRead)) {
    const decided = procurements.data ? decidedIn(procurements.data, month) : []
    const enough = decided.filter((p) => p.quotes.length >= terms.requiredQuotes).length
    rows.push({
      key: 'quotes', name: t('Quotes for every hiring'), promise: said.get('quotes') ?? '', loading: procurements.isPending,
      percent: decided.length === 0 ? null : Math.floor((enough * 100) / decided.length),
      ...judged(decided.length - enough, decided.length),
      link: { to: '/procurements', label: t('See hirings') },
      detail: procurements.data && (
        <Box component="p" sx={[line, decided.length === 0 && { color: 'text.secondary' }]}>
          {decided.length === 0 ? t('No hiring was decided in this month.') : t('{{enough}} of {{count}} hirings decided with enough quotes.', { enough, count: decided.length })}
        </Box>
      ),
    })
  }
  if (terms?.obligationsEnabled && building) {
    const data = obligations.data
    rows.push({
      key: 'obligations', name: t('Building deadlines'), promise: said.get('obligations') ?? '', loading: obligations.isPending,
      // An obligation still to be dated has missed no date, as the report of the month judges it: it asks for attention
      // without lowering the share kept.
      percent: data && data.open > data.pending ? Math.floor(((data.open - data.pending - data.overdue) * 100) / (data.open - data.pending)) : null,
      ...(data && data.overdue > 0 ? { tone: 'bad' as const, status: t('Late') } : judged((data?.dueSoon ?? 0) + (data?.pending ?? 0), data?.open ?? 0)),
      link: { to: '/commitments?tab=deadlines', label: t('See deadlines') },
      detail: data && <ObligationsLine open={data.open} overdue={data.overdue} dueSoon={data.dueSoon} pending={data.pending} />,
    })
  }
  for (const custom of terms?.custom ?? []) {
    rows.push({
      key: `custom:${custom.id}`, name: custom.text, promise: t('Marked by the manager each month'), percent: null, loading: false, custom,
      tone: custom.kept === null ? 'off' : custom.kept ? 'good' : 'bad',
      status: custom.kept === null ? t('Not marked') : custom.kept ? t('Kept') : t('Not kept'),
      detail: null,
    })
  }
  if (features.survey) {
    const result = lastSurvey?.result
    rows.push({
      key: 'survey', name: t('Satisfaction of the residents'), promise: t('Asked to the residents in a survey'), percent: result?.satisfiedPercent ?? null, loading: surveys.isPending,
      tone: 'off', status: result ? t('{{average}} out of 5', { average: averageLabel(result) }) : t('Nothing to measure'),
      link: { to: '/survey', label: t('See surveys') },
      detail: surveys.data && (lastSurvey?.result
        ? <Box component="p" sx={line}>{lastSurvey.answers === 0
          ? t('Nobody answered "{{title}}".', { title: lastSurvey.title })
          : t('{{percent}}% satisfied in "{{title}}", with {{count}} answers.', { percent: lastSurvey.result.satisfiedPercent, title: lastSurvey.title, count: lastSurvey.answers })}</Box>
        : <Box component="p" sx={[line, { color: 'text.secondary' }]}>{t('No survey has been closed yet.')}</Box>),
    })
  }

  return { contract, terms: terms as Contract | undefined, rows }
}
