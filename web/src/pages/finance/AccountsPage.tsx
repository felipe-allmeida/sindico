import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useTranslation } from 'react-i18next'
import { useAttachReceipt, useRecordEntry, useStatement, useVoidEntry } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission, type Entry, type EntryCategory, type Statement } from '../../api/types'
import { useCurrentUser } from '../../app/me'
import { visuallyHidden } from '../../app/theme'
import { FileField, acceptedFiles } from '../../components/features/files/FileField'
import { FileLink } from '../../components/features/files/FileLink'
import { Button } from '../../components/base/Button'
import { Card } from '../../components/base/Card'
import { ErrorNote } from '../../components/base/ErrorNote'
import { Field } from '../../components/base/Field'
import { Loading } from '../../components/base/Loading'
import { StatusTag } from '../../components/base/StatusTag'
import { Tag } from '../../components/base/Tag'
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
          <Typography sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 2, rowGap: 0.5 }}>
            <span><Box component="b" sx={{ fontWeight: 600 }}>{t('Payments of the units')}</Box> <Box component="span" sx={{ color: 'text.secondary' }}>{t('{{count}} payments in the month', { count: units.count })}</Box></span>
            <Box component="span" sx={{ fontWeight: 600 }}>{formatCents(units.cents)}</Box>
          </Typography>
          <Typography variant="caption" component="p" sx={{ color: 'text.secondary' }}>{t('What each unit paid is shown only to who takes care of the accounts. Here it comes as one sum, already inside the income above.')}</Typography>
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
      <Box component="dl" sx={{ m: 0, display: 'grid', gridTemplateColumns: { xs: 'repeat(1, minmax(0, 1fr))', sm: 'repeat(3, minmax(0, 1fr))' }, gap: 1.5 }}>
        <Total label={t('Income')} value={formatCents(incomeCents)} />
        <Total label={t('Expenses')} value={formatCents(expenseCents)} />
        <Total label={t('Result of the month')} value={formatCents(resultCents)} negative={resultCents < 0} />
      </Box>
      <ReceiptLine expenses={expenses} withReceipt={withReceipt} percent={receiptPercent} />
    </>
  )
}

/** A cancelled entry stays in the list, crossed out and faded. */
const voidedSx = { textDecoration: 'line-through', opacity: 0.6 } as const

function EntryRow({ entry, writes, parts }: { entry: Entry; writes: boolean; parts: boolean }) {
  const { t } = useTranslation()
  const [voiding, setVoiding] = useState(false)
  const attach = useAttachReceipt()
  const expense = entry.kind === 'Expense'
  const inputId = `receipt-${entry.id}`

  return (
    <ListItem sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 2, rowGap: 0.5 }}>
        <Typography component="span" variant="body2" sx={{ width: 48, flex: 'none', color: 'text.secondary' }}>{shortDate(entry.date)}</Typography>
        <Box component="span" sx={{ minWidth: 0, flex: '1 1 224px' }}>
          <Box component="b" sx={[{ display: 'block', fontWeight: 600 }, entry.voided && voidedSx]}>{entry.description}</Box>
          <Box component="span" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, typography: 'caption', color: 'text.secondary' }}>
            {parts && <Tag>{accountLabel(entry.account)}</Tag>}
            <Tag>{entryCategoryLabel(entry.category)}</Tag>
            {entry.supplier && <span>{entry.supplier}</span>}
          </Box>
        </Box>
        <Box component="span" sx={[{ whiteSpace: 'nowrap', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }, entry.voided && voidedSx]}>
          {expense ? '− ' : '+ '}{formatCents(entry.amountCents)}
        </Box>
      </Box>

      {entry.voided && <Typography variant="body2" sx={{ pl: 8, color: 'text.secondary' }}>{t('Cancelled: {{reason}}', { reason: entry.voidReason })}</Typography>}

      {!entry.voided && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 2, rowGap: 0.5, pl: 8, typography: 'body2' }}>
          {entry.receiptFileId && <FileLink path={`/finance/files/${entry.receiptFileId}`}>{t('See receipt')}</FileLink>}
          {expense && !entry.receiptFileId && <StatusTag tone="bad">{t('No receipt')}</StatusTag>}
          {writes && expense && !entry.receiptFileId && (
            <Box component="label" htmlFor={inputId}
              sx={{ cursor: 'pointer', fontWeight: 600, color: 'primary.main', textDecoration: 'underline', textUnderlineOffset: 4, opacity: attach.isPending ? 0.6 : undefined }}>
              {attach.isPending ? t('Sending…') : t('Attach receipt')}
              <Box component="input" id={inputId} type="file" accept={acceptedFiles} sx={visuallyHidden} disabled={attach.isPending}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => { const file = e.target.files?.[0]; if (file) attach.mutate({ id: entry.id, file }) }} />
            </Box>
          )}
          {writes && !voiding && (
            <Link component="button" type="button" onClick={() => setVoiding(true)} sx={{ color: 'text.secondary', textUnderlineOffset: 4 }}>{t('Cancel entry')}</Link>
          )}
        </Box>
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
    <Box component="form" onSubmit={submit} noValidate
      sx={{ ml: 8, display: 'flex', flexDirection: 'column', gap: 1, borderRadius: 1, border: 1, borderColor: 'divider', p: 1.5 }}>
      <Field label={t('Why this entry is being cancelled')} htmlFor={id} error={error}
        hint={t('The entry stays in the list, crossed out, with this reason.')}>
        <Input id={id} aria-invalid={!!error} {...form.register('reason')} />
      </Field>
      {cancel.isError && <ErrorNote>{errorMessage(cancel.error)}</ErrorNote>}
      <Box sx={{ display: 'flex', gap: 1 }}>
        <Button type="submit" variant="danger" disabled={cancel.isPending}>{t('Cancel entry')}</Button>
        <Button variant="ghost" onClick={onClose}>{t('Keep entry')}</Button>
      </Box>
    </Box>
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
      <Box component="form" onSubmit={submit} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {accounts.length > 0 && (
          <Field label={t('Account')} htmlFor="entry-account" hint={t('General is what every part of the building shares.')}>
            <Select id="entry-account" sx={{ maxWidth: { sm: 280 } }} {...form.register('account')}>
              {['', ...accounts].map((option) => <option key={option} value={option}>{accountLabel(option)}</option>)}
            </Select>
          </Field>
        )}
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { sm: 'minmax(0, 1fr) 170px 170px' } }}>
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
        </Box>
        <Field label={t('Description')} htmlFor="entry-description" error={errors.description?.message}>
          <Input id="entry-description" aria-invalid={!!errors.description} {...form.register('description')} />
        </Field>
        {expense && (
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { sm: 'repeat(2, minmax(0, 1fr))' } }}>
            <Field label={t('Supplier (optional)')} htmlFor="entry-supplier" error={errors.supplier?.message}>
              <Input id="entry-supplier" aria-invalid={!!errors.supplier} {...form.register('supplier')} />
            </Field>
            <Field label={t('Receipt')} htmlFor="entry-receipt" hint={t('PDF or photo, up to 10 MB. It can also be attached later.')}>
              <FileField id="entry-receipt" onChange={setReceipt} />
            </Field>
          </Box>
        )}
        {record.isError && <ErrorNote>{errorMessage(record.error)}</ErrorNote>}
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button type="submit" disabled={record.isPending}>{record.isPending ? t('Sending…') : t('Record entry')}</Button>
          <Button variant="ghost" onClick={onClose}>{t('Cancel')}</Button>
        </Box>
      </Box>
    </Card>
  )
}
