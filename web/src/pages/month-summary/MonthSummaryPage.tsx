import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { useMonthSummary, useReviewFinding } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission, type Finding, type FindingVerdict, type MonthSummary } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { t } from '../../i18n'
import { Button } from '../../components/design-system/button/Button'
import { Card } from '../../components/design-system/card/Card'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Field } from '../../components/design-system/field/Field'
import { Input } from '../../components/design-system/input/Input'
import { List } from '../../components/design-system/list/List'
import { ListItem } from '../../components/design-system/list-item/ListItem'
import { Loading } from '../../components/design-system/loading/Loading'
import { Page } from '../../components/design-system/page/Page'
import { PageHeader } from '../../components/design-system/page-header/PageHeader'
import { StatusTag } from '../../components/design-system/status-tag/StatusTag'
import { Tag } from '../../components/design-system/tag/Tag'
import { monthName, monthOrCurrent, shiftMonth } from '../../lib/dates'
import { accountLabel, entryCategoryLabel } from '../../lib/labels'
import { formatCents } from '../../lib/money'
import { AccountChips } from '../../components/features/finance/AccountChips'
import { EntryLine } from '../../components/features/finance/EntryLine'
import { FinanceLinks } from '../../components/features/finance/FinanceLinks'
import { MonthNav } from '../../components/features/finance/MonthNav'
import { Total } from '../../components/features/finance/Total'


/** How a number of the month stands against the month before, in words. */
export function against(now: number, before: number, month: string): string {
  if (now === before) return t('The same as in {{month}}', { month })
  const amount = formatCents(Math.abs(now - before))
  return now > before ? t('{{amount}} more than in {{month}}', { amount, month }) : t('{{amount}} less than in {{month}}', { amount, month })
}

export function MonthSummaryPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const writes = me.can(Permission.FinanceWrite)
  const [params, setParams] = useSearchParams()
  const asked = params.get('month')
  const month = monthOrCurrent(asked)
  const [account, setAccount] = useState<string | null>(null)
  const summary = useMonthSummary(month, account)
  const data = summary.data
  const before = monthName(shiftMonth(month, -1))

  return (
    <Page>
      <PageHeader title={t('Summary of the month')}
        description={t('The month in a few lines: what came in, what went out, what changed and what departs from the usual.')} />
      <FinanceLinks />
      <MonthNav month={month} onChange={(next) => setParams({ month: next }, { replace: true })} />
      <AccountChips accounts={data?.accounts ?? []} chosen={account} onChange={setAccount} />

      {summary.isPending && <Loading />}
      {summary.isError && <ErrorNote>{errorMessage(summary.error)}</ErrorNote>}

      {data && data.entries === 0 && (
        <Card>
          <EmptyState action={writes && <Button variant="contained" to="/accounts/import">{t('Import statement')}</Button>}>
            {t('No entries in this month.')}
          </EmptyState>
        </Card>
      )}

      {data && data.entries > 0 && (
        <>
          <Box component="dl" sx={{ m: 0, display: 'grid', gridTemplateColumns: { xs: 'repeat(1, minmax(0, 1fr))', sm: 'repeat(3, minmax(0, 1fr))' }, gap: 1.5 }}>
            <Total label={t('Income')} value={formatCents(data.incomeCents)} note={data.previous ? against(data.incomeCents, data.previous.incomeCents, before) : undefined} />
            <Total label={t('Expenses')} value={formatCents(data.expenseCents)} note={data.previous ? against(data.expenseCents, data.previous.expenseCents, before) : undefined} />
            <Total label={t('Result of the month')} value={formatCents(data.resultCents)} negative={data.resultCents < 0} />
          </Box>

          {writes && data.findings && <Findings month={month} findings={data.findings} parts={data.accounts.length > 0} />}

          <Card title={t('Largest expenses')}>
            {data.topExpenses.length === 0
              ? <EmptyState>{t('No expenses in this month.')}</EmptyState>
              : <List dividers>{data.topExpenses.map((entry) => <ListItem key={entry.id}><EntryLine entry={entry} parts={data.accounts.length > 0} /></ListItem>)}</List>}
          </Card>

          <Card title={t('What changed against {{month}}', { month: before })}>
            <Changes summary={data} />
          </Card>
        </>
      )}
    </Page>
  )
}

function Changes({ summary }: { summary: MonthSummary }) {
  const { t } = useTranslation()
  if (!summary.previous) return <EmptyState>{t('There are no entries of the month before to compare with.')}</EmptyState>
  if (summary.changes.length === 0) return <EmptyState>{t('The expenses stayed the same in every category.')}</EmptyState>
  return (
    <List dividers>
      {summary.changes.map((change) => {
        const up = change.cents > change.previousCents
        return (
          <ListItem key={change.category}><Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 2, rowGap: 0.5 }}>
            <Box component="b" sx={{ fontWeight: 600 }}>{entryCategoryLabel(change.category)}</Box>
            <Typography component="span" variant="body2">
              {up
                ? t('Up {{amount}}: from {{before}} to {{now}}', { amount: formatCents(change.cents - change.previousCents), before: formatCents(change.previousCents), now: formatCents(change.cents) })
                : t('Down {{amount}}: from {{before}} to {{now}}', { amount: formatCents(change.previousCents - change.cents), before: formatCents(change.previousCents), now: formatCents(change.cents) })}
            </Typography>
          </Box></ListItem>
        )
      })}
    </List>
  )
}

function Findings({ month, findings, parts }: { month: string; findings: Finding[]; parts: boolean }) {
  const { t } = useTranslation()
  const open = findings.filter((finding) => finding.verdict === null).length
  return (
    <Card title={t('To check')}
      action={findings.length > 0 ? <StatusTag tone={open > 0 ? 'wait' : 'good'}>{open > 0 ? t('{{count}} to check', { count: open }) : t('All checked')}</StatusTag> : undefined}>
      {findings.length === 0
        ? <EmptyState>{t('Nothing departs from the usual in this month: no payment in double, no expense far above the average, no part inside a maintenance bill and none outside its month.')}</EmptyState>
        : <List dividers>{findings.map((finding) => <FindingItem key={finding.key} month={month} finding={finding} parts={parts} />)}</List>}
    </Card>
  )
}

/** The name of a finding and why it is pointed out, in plain words. */
export function findingText(finding: Finding, month: string): { title: string; reason: string } {
  const amount = formatCents(finding.amountCents)
  switch (finding.kind) {
    case 'Duplicate':
      return { title: t('Payment in double'), reason: t('The same payment of about {{amount}} shows {{times}} times in this month. Check that only one of them was due.', { amount, times: finding.entries.length }) }
    case 'AboveAverage':
      return { title: t('Far above the usual'), reason: t('{{amount}} in this month, against an average of {{average}} in the months before.', { amount, average: formatCents(finding.referenceCents ?? 0) }) }
    case 'PartsInMaintenance':
      return { title: t('Part charged inside maintenance'), reason: t('The description mentions a part or material inside a maintenance bill. Check whether the contract already covers it.') }
    case 'OutOfCompetence':
      return {
        title: t('Outside its month'),
        reason: t('This expense is of {{competence}} and was recorded in {{month}}. An expense belongs to the month it refers to, even when the bill comes late.', {
          competence: finding.competenceMonth ? monthName(finding.competenceMonth) : '', month: monthName(month),
        }),
      }
  }
}

function FindingItem({ month, finding, parts }: { month: string; finding: Finding; parts: boolean }) {
  const { t } = useTranslation()
  const review = useReviewFinding(month)
  const [verdict, setVerdict] = useState<FindingVerdict | null>(null)
  const [note, setNote] = useState(finding.note)
  const { title, reason } = findingText(finding, month)
  const id = `note-${finding.key}`

  const save = async () => {
    const ok = await review.mutateAsync({ key: finding.key, verdict: verdict!, note }).then(() => true, () => false)
    if (ok) setVerdict(null)
  }

  return (
    <ListItem><Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
        {finding.verdict === null && <StatusTag tone="wait">{t('To check')}</StatusTag>}
        {finding.verdict === 'Cleared' && <StatusTag tone="good">{t('Checked, it is right')}</StatusTag>}
        {finding.verdict === 'Problem' && <StatusTag tone="bad">{t('Problem')}</StatusTag>}
        <Box component="b" sx={{ fontWeight: 600 }}>{title}</Box>
        {parts && <Tag>{accountLabel(finding.account)}</Tag>}
      </Box>
      <Typography variant="body2">{reason}</Typography>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, borderLeft: 2, borderColor: 'divider', pl: 1.5 }}>
        {finding.entries.map((entry) => <EntryLine key={entry.id} entry={entry} />)}
      </Box>
      {finding.verdict !== null && finding.note && <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('Note: {{note}}', { note: finding.note })}</Typography>}

      {verdict === null && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          <Button variant="outlined" color="inherit" onClick={() => setVerdict('Cleared')}>{t('It is right')}</Button>
          <Button variant="outlined" color="inherit" onClick={() => setVerdict('Problem')}>{t('It is a problem')}</Button>
        </Box>
      )}
      {verdict !== null && (
        <Box component="form" onSubmit={(event) => { event.preventDefault(); void save() }}
          sx={{ display: 'flex', flexDirection: 'column', gap: 1, borderRadius: 1, border: 1, borderColor: 'divider', p: 1.5 }}>
          <Field label={verdict === 'Cleared' ? t('Why it is right (optional)') : t('What the problem is (optional)')} htmlFor={id}
            hint={t('The note stays with this item for whoever looks at the month later.')}>
            <Input id={id} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} />
          </Field>
          {review.isError && <ErrorNote>{errorMessage(review.error)}</ErrorNote>}
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            <Button variant="contained" type="submit" fullWidth={false} disabled={review.isPending}>{verdict === 'Cleared' ? t('Mark as right') : t('Mark as a problem')}</Button>
            <Button variant="outlined" color="inherit" onClick={() => setVerdict(null)}>{t('Cancel')}</Button>
          </Box>
        </Box>
      )}
    </Box></ListItem>
  )
}
