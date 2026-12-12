import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { useMonthSummary, useReviewFinding } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission, type Finding, type FindingVerdict, type MonthSummary } from '../../api/types'
import { useCurrentUser } from '../../app/me'
import { t } from '../../i18n'
import { Button, LinkButton } from '../../components/base/Button'
import { Card } from '../../components/base/Card'
import { EmptyState } from '../../components/composed/EmptyState'
import { ErrorNote } from '../../components/base/ErrorNote'
import { Field } from '../../components/base/Field'
import { Input } from '../../components/base/Input'
import { List, ListItem } from '../../components/base/List'
import { Loading } from '../../components/base/Loading'
import { Page } from '../../components/base/Page'
import { PageHeader } from '../../components/composed/PageHeader'
import { StatusTag } from '../../components/base/StatusTag'
import { Tag } from '../../components/base/Tag'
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
          <EmptyState action={writes && <LinkButton to="/accounts/import">{t('Import statement')}</LinkButton>}>
            {t('No entries in this month.')}
          </EmptyState>
        </Card>
      )}

      {data && data.entries > 0 && (
        <>
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Total label={t('Income')} value={formatCents(data.incomeCents)} note={data.previous ? against(data.incomeCents, data.previous.incomeCents, before) : undefined} />
            <Total label={t('Expenses')} value={formatCents(data.expenseCents)} note={data.previous ? against(data.expenseCents, data.previous.expenseCents, before) : undefined} />
            <Total label={t('Result of the month')} value={formatCents(data.resultCents)} negative={data.resultCents < 0} />
          </dl>

          {writes && data.findings && <Findings month={month} findings={data.findings} parts={data.accounts.length > 0} />}

          <Card title={t('Largest expenses')}>
            {data.topExpenses.length === 0
              ? <EmptyState>{t('No expenses in this month.')}</EmptyState>
              : <List>{data.topExpenses.map((entry) => <ListItem key={entry.id}><EntryLine entry={entry} parts={data.accounts.length > 0} /></ListItem>)}</List>}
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
    <List>
      {summary.changes.map((change) => {
        const up = change.cents > change.previousCents
        return (
          <ListItem key={change.category} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <b className="font-semibold">{entryCategoryLabel(change.category)}</b>
            <span className="text-small">
              {up
                ? t('Up {{amount}}: from {{before}} to {{now}}', { amount: formatCents(change.cents - change.previousCents), before: formatCents(change.previousCents), now: formatCents(change.cents) })
                : t('Down {{amount}}: from {{before}} to {{now}}', { amount: formatCents(change.previousCents - change.cents), before: formatCents(change.previousCents), now: formatCents(change.cents) })}
            </span>
          </ListItem>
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
      action={findings.length > 0 && <StatusTag tone={open > 0 ? 'wait' : 'good'}>{open > 0 ? t('{{count}} to check', { count: open }) : t('All checked')}</StatusTag>}>
      {findings.length === 0
        ? <EmptyState>{t('Nothing departs from the usual in this month: no payment in double, no expense far above the average, no part inside a maintenance bill and none outside its month.')}</EmptyState>
        : <List>{findings.map((finding) => <FindingItem key={finding.key} month={month} finding={finding} parts={parts} />)}</List>}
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
    <ListItem className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {finding.verdict === null && <StatusTag tone="wait">{t('To check')}</StatusTag>}
        {finding.verdict === 'Cleared' && <StatusTag tone="good">{t('Checked, it is right')}</StatusTag>}
        {finding.verdict === 'Problem' && <StatusTag tone="bad">{t('Problem')}</StatusTag>}
        <b className="font-semibold">{title}</b>
        {parts && <Tag>{accountLabel(finding.account)}</Tag>}
      </div>
      <p className="text-small">{reason}</p>
      <div className="flex flex-col gap-2 border-l-2 border-line pl-3">
        {finding.entries.map((entry) => <EntryLine key={entry.id} entry={entry} />)}
      </div>
      {finding.verdict !== null && finding.note && <p className="text-small text-muted">{t('Note: {{note}}', { note: finding.note })}</p>}

      {verdict === null && (
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" onClick={() => setVerdict('Cleared')}>{t('It is right')}</Button>
          <Button variant="ghost" onClick={() => setVerdict('Problem')}>{t('It is a problem')}</Button>
        </div>
      )}
      {verdict !== null && (
        <form onSubmit={(event) => { event.preventDefault(); void save() }} className="flex flex-col gap-2 rounded-field border border-line p-3">
          <Field label={verdict === 'Cleared' ? t('Why it is right (optional)') : t('What the problem is (optional)')} htmlFor={id}
            hint={t('The note stays with this item for whoever looks at the month later.')}>
            <Input id={id} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} />
          </Field>
          {review.isError && <ErrorNote>{errorMessage(review.error)}</ErrorNote>}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={review.isPending}>{verdict === 'Cleared' ? t('Mark as right') : t('Mark as a problem')}</Button>
            <Button variant="ghost" onClick={() => setVerdict(null)}>{t('Cancel')}</Button>
          </div>
        </form>
      )}
    </ListItem>
  )
}
