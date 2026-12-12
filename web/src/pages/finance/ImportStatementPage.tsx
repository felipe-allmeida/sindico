import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate } from 'react-router'
import { useConfirmImport, useImports, usePreviewImport, useStatement } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission, type ImportLine, type StatementImport } from '../../api/types'
import { useCurrentUser } from '../../app/me'
import { FileField, acceptedStatements } from '../../components/features/files/FileField'
import { Button, LinkButton } from '../../components/base/Button'
import { Card } from '../../components/base/Card'
import { EmptyState } from '../../components/composed/EmptyState'
import { ErrorNote } from '../../components/base/ErrorNote'
import { Field } from '../../components/base/Field'
import { List, ListItem } from '../../components/base/List'
import { Page } from '../../components/base/Page'
import { PageHeader } from '../../components/composed/PageHeader'
import { Select } from '../../components/base/Select'
import { StatusTag } from '../../components/base/StatusTag'
import { Tag } from '../../components/base/Tag'
import { fullDate, monthName } from '../../lib/dates'
import { accountLabel, entryCategoryLabel } from '../../lib/labels'
import { formatCents } from '../../lib/money'
import { EntryLine } from '../../components/features/finance/EntryLine'
import { FinanceLinks } from '../../components/features/finance/FinanceLinks'
import { Total } from '../../components/features/finance/Total'

export function ImportStatementPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const writes = me.can(Permission.FinanceWrite)
  // The statement of the current month is only asked for the list of accounts of the building.
  const accounts = useStatement('', writes).data?.accounts ?? []
  const imports = useImports(writes)
  const preview = usePreviewImport()
  const confirm = useConfirmImport()
  const [file, setFile] = useState<File | null>(null)
  const [account, setAccount] = useState('')
  // Changing this key empties the file field, which the browser does not let the page set.
  const [round, setRound] = useState(0)

  if (!writes) return <Navigate to="/accounts" replace />

  const restart = () => { setFile(null); preview.reset(); confirm.reset(); setRound(round + 1) }
  const choose = (chosen: File | null) => { setFile(chosen); preview.reset(); confirm.reset() }
  const done = confirm.data
  const shown = done ?? preview.data
  const fund = shown?.book === 'ReserveFund'

  return (
    <Page>
      <PageHeader title={t('Import statement')}
        description={t('Send the statement of the administrator, in Excel or PDF. You check the entries first, and nothing is recorded before you confirm.')} />
      <FinanceLinks />

      {!done && (
        <Card title={t('1. Choose the file')}>
          <form onSubmit={(event) => { event.preventDefault(); if (file) preview.mutate({ file, account }) }} noValidate className="flex flex-col gap-4">
            {accounts.length > 0 && (
              <Field label={t('Account of this statement')} htmlFor="import-account" hint={t('The administrator has one statement for each account and each month. General is what every part of the building shares.')}>
                <Select id="import-account" className="sm:max-w-[280px]" value={account} onChange={(event) => { setAccount(event.target.value); preview.reset() }}>
                  {['', ...accounts].map((option) => <option key={option} value={option}>{accountLabel(option)}</option>)}
                </Select>
              </Field>
            )}
            <Field label={t('Statement file')} htmlFor="import-file" hint={t('The Excel (.xlsx) exported by the panel of the administrator, or the closed statement in PDF. Up to 10 MB. Sending the same file twice does not repeat any entry.')}>
              <FileField key={round} id="import-file" accept={acceptedStatements} onChange={choose} />
            </Field>
            {preview.isError && <ErrorNote>{errorMessage(preview.error)}</ErrorNote>}
            {!preview.data && (
              <div>
                <Button type="submit" disabled={!file || preview.isPending}>{preview.isPending ? t('Reading…') : t('Check the file')}</Button>
              </div>
            )}
          </form>
        </Card>
      )}

      {shown && (
        <Card title={done ? t('Statement imported') : t('2. Check and confirm')}>
          <div className="flex flex-col gap-4">
            <Overview statement={shown} done={!!done} accounts={accounts} />
            {confirm.isError && <ErrorNote>{errorMessage(confirm.error)}</ErrorNote>}
            {!done && (
              <div className="flex flex-wrap gap-2">
                <Button disabled={(shown.new === 0 && !fund) || confirm.isPending} onClick={() => file && confirm.mutate({ file, account })}>
                  {confirm.isPending ? t('Importing…') : fund ? t('Record the balance of the fund') : t('Import {{count}} entries', { count: shown.new })}
                </Button>
                <Button variant="ghost" onClick={restart}>{t('Choose another file')}</Button>
              </div>
            )}
            {done && (
              <div className="flex flex-wrap gap-2">
                <LinkButton to={`/accounts/summary?month=${done.lastDate.slice(0, 7)}`}>{t('See the summary of {{month}}', { month: monthName(done.lastDate.slice(0, 7)) })}</LinkButton>
                <Button variant="ghost" onClick={restart}>{t('Import another file')}</Button>
              </div>
            )}
          </div>
        </Card>
      )}

      {shown && !done && !fund && (
        <Card title={t('Entries of the file')}>
          <List>{shown.lines.map((line) => <Line key={line.number} line={line} />)}</List>
        </Card>
      )}

      <Card title={t('Statements already imported')}>
        {imports.isError && <ErrorNote>{errorMessage(imports.error)}</ErrorNote>}
        {imports.data?.length === 0 && <EmptyState>{t('None yet. The first statement imported shows here, with the days it covers.')}</EmptyState>}
        {imports.data && imports.data.length > 0 && (
          <List>
            {imports.data.map((record) => (
              <ListItem key={record.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <span className="min-w-0">
                  <b className="block break-words font-semibold">{record.fileName || t('Statement')}</b>
                  <span className="flex flex-wrap items-center gap-2 text-caption text-muted">
                    {accounts.length > 0 && <Tag>{accountLabel(record.account)}</Tag>}
                    <span>{t('{{from}} to {{to}}', { from: fullDate(record.firstDate), to: fullDate(record.lastDate) })}</span>
                  </span>
                </span>
                <span className="text-small text-muted">{record.entries === 0 ? t('Balance of the fund') : t('{{count}} entries', { count: record.entries })}</span>
              </ListItem>
            ))}
          </List>
        )}
      </Card>
    </Page>
  )
}

/**
 * Whether the account written in the file seems to be another than the one chosen. The administrator writes the name of
 * the building with the part inside it, so the file of a part names that part, and the file of the general account names none.
 */
export function namesAnotherAccount(named: string | null, chosen: string, accounts: string[]): boolean {
  const text = (named ?? '').toLocaleUpperCase('pt-BR')
  if (!text.trim()) return false
  if (chosen) return !text.includes(chosen.toLocaleUpperCase('pt-BR'))
  return text.trim() !== 'GERAL' && (accounts.length === 0 || accounts.some((part) => text.includes(part.toLocaleUpperCase('pt-BR'))))
}

function Overview({ statement, done, accounts }: { statement: StatementImport; done: boolean; accounts: string[] }) {
  const { t } = useTranslation()
  const named = statement.fileAccount
  const otherAccount = namesAnotherAccount(named, statement.account, accounts)
  const informed = (cents: number | null) => (cents === null ? '—' : formatCents(cents))
  const missing = (cents: number | null) => (cents === null ? t('Not informed in the statement') : undefined)
  const fund = statement.book === 'ReserveFund'
  const { openingBalanceCents: opening, previousClosingCents: before } = statement

  return (
    <>
      <p>
        {t('{{file}}: {{from}} to {{to}}, account {{account}}.', {
          file: statement.fileName, from: fullDate(statement.firstDate), to: fullDate(statement.lastDate), account: accountLabel(statement.account),
        })}
      </p>
      {otherAccount && !done && (
        <p><StatusTag tone="wait">{t('Attention')}</StatusTag> {t('The file says it is of the account "{{named}}". Check the account chosen above before importing.', { named })}</p>
      )}
      {fund && (
        <p>{t('This file is the statement of the reserve fund. Only the balance of the fund is kept, for the panel; its {{count}} lines do not become entries.', { count: statement.fileLines })}</p>
      )}
      {opening !== null && before !== null && opening === before && (
        <p><StatusTag tone="good">{t('Checked')}</StatusTag> {t('The file opens with {{amount}}, the same balance the month before closed with.', { amount: formatCents(opening) })}</p>
      )}
      {opening !== null && before !== null && opening !== before && (
        <p><StatusTag tone="wait">{t('Attention')}</StatusTag> {t('The file opens with {{opening}}, but the month before closed with {{before}} in the statement imported here. Check whether that month was imported after it closed.', { opening: formatCents(opening), before: formatCents(before) })}</p>
      )}
      <div className="flex flex-wrap gap-2">
        {fund && <StatusTag tone="good">{done ? t('Balance of the fund recorded') : t('Balance of the fund read')}</StatusTag>}
        {!fund && <StatusTag tone="good">{done ? t('{{count}} entries imported', { count: statement.new }) : t('{{count}} new entries', { count: statement.new })}</StatusTag>}
        {statement.repeated > 0 && <StatusTag tone="off">{t('{{count}} already imported, left out', { count: statement.repeated })}</StatusTag>}
        {statement.invalid > 0 && <StatusTag tone="bad">{t('{{count}} with a problem, left out', { count: statement.invalid })}</StatusTag>}
      </div>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {!fund && <Total label={t('Income')} value={formatCents(statement.incomeCents)} />}
        {!fund && <Total label={t('Expenses')} value={formatCents(statement.expenseCents)} />}
        <Total label={t('Balance')} value={informed(statement.closingBalanceCents)} negative={(statement.closingBalanceCents ?? 0) < 0} note={missing(statement.closingBalanceCents)} />
        <Total label={t('Reserve fund')} value={informed(statement.reserveFundCents)} note={missing(statement.reserveFundCents)} />
        <Total label={t('Events fund')} value={informed(statement.eventsFundCents)} note={missing(statement.eventsFundCents)} />
        <Total label={t('Late fees owed')} value={informed(statement.delinquencyCents)} note={missing(statement.delinquencyCents)} />
      </dl>
    </>
  )
}

function Line({ line }: { line: ImportLine }) {
  const { t } = useTranslation()
  return (
    <ListItem className="flex flex-col gap-1">
      <EntryLine entry={{ ...line, account: '' }} />
      <div className="flex flex-wrap items-center gap-2 pl-16 text-caption text-muted">
        <Tag>{entryCategoryLabel(line.category)}</Tag>
        {line.competenceMonth && <Tag>{t('Of {{month}}', { month: monthName(line.competenceMonth) })}</Tag>}
        {line.status === 'Repeated' && <StatusTag tone="off">{t('Already imported')}</StatusTag>}
        {line.status === 'Invalid' && <StatusTag tone="bad">{line.error ?? t('Left out')}</StatusTag>}
      </div>
    </ListItem>
  )
}
