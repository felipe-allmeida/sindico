import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { useAttachReceipt, useRecordEntry, useStatement, useVoidEntry } from '../api/queries'
import { errorMessage } from '../api/client'
import { Permission, type Entry, type EntryCategory, type Statement } from '../api/types'
import { useCurrentUser } from '../app/me'
import { FileField, FileLink, acceptedFiles } from '../components/files'
import { Button, Card, ErrorNote, Field, Loading, Tag, cx, inputClass } from '../components/ui'
import { currentMonth, monthName, shiftMonth, shortDate, todayISO } from '../lib/dates'
import { accountLabel, entryCategoryLabel, expenseCategories, incomeCategories, isExpense } from '../lib/labels'
import { formatCents, parseMoney, totalsOf } from '../lib/money'
import { newEntrySchema, reasonSchema, type NewEntryForm, type ReasonForm } from '../lib/schemas'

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

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[32px] leading-tight">{t('Accounts')}</h1>
          <p className="text-muted">
            {t('What came in and what went out, with the receipt of each expense. Everyone in the building sees this screen.')}
            {accounts.length > 0 && !writes && ' ' + t('You see the general account and the account of your part of the building.')}
          </p>
        </div>
        {writes && !adding && <Button onClick={() => setAdding(true)}>{t('Add entry')}</Button>}
      </header>

      {adding && <NewEntry accounts={accounts} onClose={() => setAdding(false)} />}

      <nav aria-label={t('Month')} className="flex items-center gap-3">
        <Button variant="ghost" aria-label={t('Previous month')} onClick={() => setMonth(shiftMonth(month, -1))}>‹</Button>
        <b className="min-w-[11rem] text-center font-display text-[19px] first-letter:uppercase">{monthName(month)}</b>
        <Button variant="ghost" aria-label={t('Next month')} disabled={month >= currentMonth()} onClick={() => setMonth(shiftMonth(month, 1))}>›</Button>
      </nav>

      {statement.isPending && <Loading />}
      {statement.isError && <ErrorNote>{errorMessage(statement.error)}</ErrorNote>}
      {accounts.length > 0 && (
        <div role="group" aria-label={t('Accounts')} className="flex flex-wrap gap-2">
          {[null, '', ...accounts].map((option) => (
            <button key={option ?? 'all'} type="button" aria-pressed={chosen === option} onClick={() => setAccount(option)}
              className={cx('min-h-[40px] rounded-full border px-4 text-[14.5px] font-semibold', chosen === option ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface hover:bg-accent-soft')}>
              {option === null ? t('All accounts') : accountLabel(option)}
            </button>
          ))}
        </div>
      )}
      {statement.data && <Totals statement={chosen === null ? statement.data : { ...statement.data, ...totalsOf(entries) }} />}
      {statement.data && entries.length === 0 && <p className="text-muted">{t('No entries in this month.')}</p>}
      {statement.data && entries.length > 0 && (
        <Card>
          <ul className="flex flex-col divide-y divide-line">
            {entries.map((entry) => <EntryRow key={entry.id} entry={entry} writes={writes} parts={accounts.length > 0} />)}
          </ul>
        </Card>
      )}
    </div>
  )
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

function Total({ label, value, negative }: { label: string; value: string; negative?: boolean }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <dt className="text-[14px] font-semibold text-muted">{label}</dt>
      <dd className={cx('mt-1 font-display text-[26px] font-bold leading-tight', negative && 'text-danger')}>{value}</dd>
    </div>
  )
}

/** How many expenses of the month have a receipt, in words. */
export function ReceiptLine({ expenses, withReceipt, percent }: { expenses: number; withReceipt: number; percent: number | null }) {
  const { t } = useTranslation()
  if (percent === null) return <p className="text-muted">{t('No expenses in this month.')}</p>
  const missing = expenses - withReceipt
  return (
    <p>
      <b className="font-semibold">{t('{{withReceipt}} of {{count}} expenses with a receipt ({{percent}}%).', { withReceipt, count: expenses, percent })}</b>{' '}
      {missing > 0 && <span className="font-semibold text-danger">{t('{{count}} without a receipt.', { count: missing })}</span>}
    </p>
  )
}

function EntryRow({ entry, writes, parts }: { entry: Entry; writes: boolean; parts: boolean }) {
  const { t } = useTranslation()
  const [voiding, setVoiding] = useState(false)
  const attach = useAttachReceipt()
  const expense = entry.kind === 'Expense'
  const inputId = `receipt-${entry.id}`

  return (
    <li className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <span className="w-12 flex-none text-[14px] text-muted">{shortDate(entry.date)}</span>
        <span className="min-w-0 flex-1 basis-56">
          <b className={cx('block font-semibold', entry.voided && 'line-through opacity-60')}>{entry.description}</b>
          <span className="flex flex-wrap items-center gap-2 text-[13.5px] text-muted">
            {parts && <Tag>{accountLabel(entry.account)}</Tag>}
            <Tag>{entryCategoryLabel(entry.category)}</Tag>
            {entry.supplier && <span>{entry.supplier}</span>}
          </span>
        </span>
        <span className={cx('whitespace-nowrap font-semibold tabular-nums', entry.voided && 'line-through opacity-60')}>
          {expense ? '− ' : '+ '}{formatCents(entry.amountCents)}
        </span>
      </div>

      {entry.voided && <p className="pl-16 text-[14px] text-muted">{t('Cancelled: {{reason}}', { reason: entry.voidReason })}</p>}

      {!entry.voided && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pl-16 text-[14px]">
          {entry.receiptFileId && <FileLink path={`/finance/files/${entry.receiptFileId}`}>{t('See receipt')}</FileLink>}
          {expense && !entry.receiptFileId && <span className="rounded-full bg-danger-soft px-2.5 py-0.5 text-[13.5px] font-semibold text-danger">{t('No receipt')}</span>}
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
    </li>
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
    <form onSubmit={submit} noValidate className="ml-16 flex flex-col gap-2 rounded-lg border border-line p-3">
      <Field label={t('Why this entry is being cancelled')} htmlFor={id} error={error}
        hint={t('The entry stays in the list, crossed out, with this reason.')}>
        <input id={id} className={inputClass} aria-invalid={!!error} {...form.register('reason')} />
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
            <select id="entry-account" className={cx(inputClass, 'sm:max-w-[280px]')} {...form.register('account')}>
              {['', ...accounts].map((option) => <option key={option} value={option}>{accountLabel(option)}</option>)}
            </select>
          </Field>
        )}
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_170px_170px]">
          <Field label={t('Type')} htmlFor="entry-category">
            <select id="entry-category" className={inputClass} {...form.register('category')}>
              <optgroup label={t('Expenses')}>
                {expenseCategories.map((c) => <option key={c} value={c}>{entryCategoryLabel(c)}</option>)}
              </optgroup>
              <optgroup label={t('Income')}>
                {incomeCategories.map((c) => <option key={c} value={c}>{entryCategoryLabel(c)}</option>)}
              </optgroup>
            </select>
          </Field>
          <Field label={t('Date')} htmlFor="entry-date" error={errors.date?.message}>
            <input id="entry-date" type="date" max={todayISO()} className={inputClass} aria-invalid={!!errors.date} {...form.register('date')} />
          </Field>
          <Field label={t('Amount (R$)')} htmlFor="entry-amount" error={errors.amount?.message}>
            <input id="entry-amount" inputMode="decimal" placeholder="0,00" className={inputClass} aria-invalid={!!errors.amount} {...form.register('amount')} />
          </Field>
        </div>
        <Field label={t('Description')} htmlFor="entry-description" error={errors.description?.message}>
          <input id="entry-description" className={inputClass} aria-invalid={!!errors.description} {...form.register('description')} />
        </Field>
        {expense && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('Supplier (optional)')} htmlFor="entry-supplier" error={errors.supplier?.message}>
              <input id="entry-supplier" className={inputClass} aria-invalid={!!errors.supplier} {...form.register('supplier')} />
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
