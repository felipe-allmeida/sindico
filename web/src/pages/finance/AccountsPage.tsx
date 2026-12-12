import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { useAttachReceipt, useRecordEntry, useStatement, useVoidEntry } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission, type Entry, type EntryCategory, type Statement } from '../../api/types'
import { useCurrentUser } from '../../app/me'
import { FileField, acceptedFiles } from '../../components/features/files/FileField'
import { FileLink } from '../../components/features/files/FileLink'
import { Button } from '../../components/base/Button'
import { Card } from '../../components/base/Card'
import { ErrorNote } from '../../components/base/ErrorNote'
import { Field } from '../../components/base/Field'
import { Loading } from '../../components/base/Loading'
import { Tag } from '../../components/base/Tag'
import { cx } from '../../lib/cx'
import { List, ListItem } from '../../components/base/List'
import { PageHeader } from '../../components/composed/PageHeader'
import { Input } from '../../components/base/Input'
import { Select } from '../../components/base/Select'
import { EmptyState } from '../../components/composed/EmptyState'
import { Page } from '../../components/base/Page'
import { currentMonth, shortDate, todayISO } from '../../lib/dates'
import { accountLabel, entryCategoryLabel, expenseCategories, incomeCategories, isExpense } from '../../lib/labels'
import { formatCents, parseMoney, totalsOf } from '../../lib/money'
import { AccountChips } from '../../components/features/finance/AccountChips'
import { FinanceLinks } from '../../components/features/finance/FinanceLinks'
import { MonthNav } from '../../components/features/finance/MonthNav'
import { Total } from '../../components/features/finance/Total'
import { newEntrySchema, reasonSchema, type NewEntryForm, type ReasonForm } from '../../lib/schemas'
import { ReceiptLine } from '../../components/features/finance/ReceiptLine'

export function AccountsPage() {
  const { t } = useTranslation()
  const me = useCurrentUser()
  const writes = me.can(Permission.FinanceWrite)
  const [month, setMonth] = useState(currentMonth())
  const [adding, setAdding] = useState(false)
  const statement = useStatement(month)
  // null shows every account this person reads; '' is the general account.
  const [account, setAccount] = useState<string | null>(null)
  const accounts = statement.data?.accounts ?? []
  const chosen = account !== null && (account === '' || accounts.includes(account)) ? account : null
  const entries = (statement.data?.entries ?? []).filter((entry) => chosen === null || entry.account === chosen)
  // What the units paid reaches who does not record the accounts as one sum, never payment by payment.
  const paid = (statement.data?.unitPayments ?? []).filter((sum) => chosen === null || sum.account === chosen)
  const units = { count: paid.reduce((n, sum) => n + sum.count, 0), cents: paid.reduce((n, sum) => n + sum.cents, 0) }

  return (
    <Page>
      <PageHeader title={t('Accounts')} description={<>
        {t('What came in and what went out, with the receipt of each expense. Everyone in the building sees this screen.')}
        {accounts.length > 0 && !writes && ' ' + t('You see the general account and the account of your part of the building.')}
      </>}>
        {writes && !adding && <Button onClick={() => setAdding(true)}>{t('Add entry')}</Button>}
      </PageHeader>
      <FinanceLinks />

      {adding && <NewEntry accounts={accounts} onClose={() => setAdding(false)} />}

      <MonthNav month={month} onChange={setMonth} />

      {statement.isPending && <Loading />}
      {statement.isError && <ErrorNote>{errorMessage(statement.error)}</ErrorNote>}
      <AccountChips accounts={accounts} chosen={chosen} onChange={setAccount} />
      {statement.data && <Totals statement={chosen === null ? statement.data : { ...statement.data, ...withUnits(totalsOf(entries), units.cents) }} />}
      {units.count > 0 && (
        <Card>
          <p className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <span><b className="font-semibold">{t('Payments of the units')}</b> <span className="text-muted">{t('{{count}} payments in the month', { count: units.count })}</span></span>
            <span className="font-semibold">{formatCents(units.cents)}</span>
          </p>
          <p className="text-caption text-muted">{t('What each unit paid is shown only to who takes care of the accounts. Here it comes as one sum, already inside the income above.')}</p>
        </Card>
      )}
      {statement.data && entries.length === 0 && units.count === 0 && <EmptyState>{t('No entries in this month.')}</EmptyState>}
      {statement.data && entries.length > 0 && (
        <Card>
          <List>
            {entries.map((entry) => <EntryRow key={entry.id} entry={entry} writes={writes} parts={accounts.length > 0} />)}
          </List>
        </Card>
      )}
    </Page>
  )
}

/** Adds what the units paid to the totals worked out from the entries listed. */
function withUnits<T extends { incomeCents: number; resultCents: number }>(totals: T, cents: number): T {
  return { ...totals, incomeCents: totals.incomeCents + cents, resultCents: totals.resultCents + cents }
}

function Totals({ statement }: { statement: Statement }) {
  const { t } = useTranslation()
  const { incomeCents, expenseCents, resultCents, expenses, withReceipt, receiptPercent } = statement
  return (
    <>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Total label={t('Income')} value={formatCents(incomeCents)} />
        <Total label={t('Expenses')} value={formatCents(expenseCents)} />
        <Total label={t('Result of the month')} value={formatCents(resultCents)} negative={resultCents < 0} />
      </dl>
      <ReceiptLine expenses={expenses} withReceipt={withReceipt} percent={receiptPercent} />
    </>
  )
}

function EntryRow({ entry, writes, parts }: { entry: Entry; writes: boolean; parts: boolean }) {
  const { t } = useTranslation()
  const [voiding, setVoiding] = useState(false)
  const attach = useAttachReceipt()
  const expense = entry.kind === 'Expense'
  const inputId = `receipt-${entry.id}`

  return (
    <ListItem className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <span className="w-12 flex-none text-small text-muted">{shortDate(entry.date)}</span>
        <span className="min-w-0 flex-1 basis-56">
          <b className={cx('block font-semibold', entry.voided && 'line-through opacity-60')}>{entry.description}</b>
          <span className="flex flex-wrap items-center gap-2 text-caption text-muted">
            {parts && <Tag>{accountLabel(entry.account)}</Tag>}
            <Tag>{entryCategoryLabel(entry.category)}</Tag>
            {entry.supplier && <span>{entry.supplier}</span>}
          </span>
        </span>
        <span className={cx('whitespace-nowrap font-semibold tabular-nums', entry.voided && 'line-through opacity-60')}>
          {expense ? '− ' : '+ '}{formatCents(entry.amountCents)}
        </span>
      </div>

      {entry.voided && <p className="pl-16 text-small text-muted">{t('Cancelled: {{reason}}', { reason: entry.voidReason })}</p>}

      {!entry.voided && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pl-16 text-small">
          {entry.receiptFileId && <FileLink path={`/finance/files/${entry.receiptFileId}`}>{t('See receipt')}</FileLink>}
          {expense && !entry.receiptFileId && <span className="rounded-full bg-danger-soft px-2.5 py-0.5 text-caption font-semibold text-danger">{t('No receipt')}</span>}
          {writes && expense && !entry.receiptFileId && (
            <label htmlFor={inputId} className={cx('cursor-pointer font-semibold text-accent underline underline-offset-4', attach.isPending && 'opacity-60')}>
              {attach.isPending ? t('Sending…') : t('Attach receipt')}
              <input id={inputId} type="file" accept={acceptedFiles} className="sr-only" disabled={attach.isPending}
                onChange={(e) => { const file = e.target.files?.[0]; if (file) attach.mutate({ id: entry.id, file }) }} />
            </label>
          )}
          {writes && !voiding && (
            <button type="button" onClick={() => setVoiding(true)} className="text-muted underline underline-offset-4">{t('Cancel entry')}</button>
          )}
        </div>
      )}
      {attach.isError && <ErrorNote>{errorMessage(attach.error)}</ErrorNote>}
      {voiding && !entry.voided && <VoidForm entry={entry} onClose={() => setVoiding(false)} />}
    </ListItem>
  )
}

function VoidForm({ entry, onClose }: { entry: Entry; onClose: () => void }) {
  const { t } = useTranslation()
  const cancel = useVoidEntry()
  const form = useForm<ReasonForm>({ resolver: zodResolver(reasonSchema), defaultValues: { reason: '' } })
  const error = form.formState.errors.reason?.message
  const id = `void-${entry.id}`

  const submit = form.handleSubmit(async ({ reason }) => {
    const ok = await cancel.mutateAsync({ id: entry.id, reason }).then(() => true, () => false)
    if (ok) onClose()
  })

  return (
    <form onSubmit={submit} noValidate className="ml-16 flex flex-col gap-2 rounded-field border border-line p-3">
      <Field label={t('Why this entry is being cancelled')} htmlFor={id} error={error}
        hint={t('The entry stays in the list, crossed out, with this reason.')}>
        <Input id={id} aria-invalid={!!error} {...form.register('reason')} />
      </Field>
      {cancel.isError && <ErrorNote>{errorMessage(cancel.error)}</ErrorNote>}
      <div className="flex gap-2">
        <Button type="submit" variant="danger" disabled={cancel.isPending}>{t('Cancel entry')}</Button>
        <Button variant="ghost" onClick={onClose}>{t('Keep entry')}</Button>
      </div>
    </form>
  )
}

function NewEntry({ accounts, onClose }: { accounts: string[]; onClose: () => void }) {
  const { t } = useTranslation()
  const record = useRecordEntry()
  const [receipt, setReceipt] = useState<File | null>(null)
  const form = useForm<NewEntryForm>({
    resolver: zodResolver(newEntrySchema),
    defaultValues: { account: '', date: todayISO(), description: '', category: 'Maintenance', amount: '', supplier: '' },
  })
  const errors = form.formState.errors
  const expense = isExpense(form.watch('category'))

  const submit = form.handleSubmit(async (values) => {
    const ok = await record.mutateAsync({
      account: values.account, date: values.date, description: values.description, category: values.category as EntryCategory,
      amountCents: parseMoney(values.amount)!, supplier: expense ? values.supplier : '', receipt: expense ? receipt : null,
    }).then(() => true, () => false)
    if (ok) onClose()
  })

  return (
    <Card title={t('Add entry')}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        {accounts.length > 0 && (
          <Field label={t('Account')} htmlFor="entry-account" hint={t('General is what every part of the building shares.')}>
            <Select id="entry-account" className="sm:max-w-[280px]" {...form.register('account')}>
              {['', ...accounts].map((option) => <option key={option} value={option}>{accountLabel(option)}</option>)}
            </Select>
          </Field>
        )}
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_170px_170px]">
          <Field label={t('Type')} htmlFor="entry-category">
            <Select id="entry-category" {...form.register('category')}>
              <optgroup label={t('Expenses')}>
                {expenseCategories.map((c) => <option key={c} value={c}>{entryCategoryLabel(c)}</option>)}
              </optgroup>
              <optgroup label={t('Income')}>
                {incomeCategories.map((c) => <option key={c} value={c}>{entryCategoryLabel(c)}</option>)}
              </optgroup>
            </Select>
          </Field>
          <Field label={t('Date')} htmlFor="entry-date" error={errors.date?.message}>
            <Input id="entry-date" type="date" max={todayISO()} aria-invalid={!!errors.date} {...form.register('date')} />
          </Field>
          <Field label={t('Amount (R$)')} htmlFor="entry-amount" error={errors.amount?.message}>
            <Input id="entry-amount" inputMode="decimal" placeholder="0,00" aria-invalid={!!errors.amount} {...form.register('amount')} />
          </Field>
        </div>
        <Field label={t('Description')} htmlFor="entry-description" error={errors.description?.message}>
          <Input id="entry-description" aria-invalid={!!errors.description} {...form.register('description')} />
        </Field>
        {expense && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('Supplier (optional)')} htmlFor="entry-supplier" error={errors.supplier?.message}>
              <Input id="entry-supplier" aria-invalid={!!errors.supplier} {...form.register('supplier')} />
            </Field>
            <Field label={t('Receipt')} htmlFor="entry-receipt" hint={t('PDF or photo, up to 10 MB. It can also be attached later.')}>
              <FileField id="entry-receipt" onChange={setReceipt} />
            </Field>
          </div>
        )}
        {record.isError && <ErrorNote>{errorMessage(record.error)}</ErrorNote>}
        <div className="flex gap-2">
          <Button type="submit" disabled={record.isPending}>{record.isPending ? t('Sending…') : t('Record entry')}</Button>
          <Button variant="ghost" onClick={onClose}>{t('Cancel')}</Button>
        </div>
      </form>
    </Card>
  )
}
