import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useAddQuote, useDecideProcurement, useProcurement } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission, type Procurement, type Quote } from '../../api/types'
import { useCurrentUser } from '../../app/me'
import { FileField } from '../../components/features/files/FileField'
import { FileLink } from '../../components/features/files/FileLink'
import { Button } from '../../components/base/Button'
import { Card } from '../../components/base/Card'
import { ErrorNote } from '../../components/base/ErrorNote'
import { Field } from '../../components/base/Field'
import { Loading } from '../../components/base/Loading'
import { Tag } from '../../components/base/Tag'
import { cx } from '../../lib/cx'
import { List, ListItem } from '../../components/base/List'
import { Textarea } from '../../components/base/Textarea'
import { Input } from '../../components/base/Input'
import { EmptyState } from '../../components/composed/EmptyState'
import { DetailHeader } from '../../components/composed/DetailHeader'
import { whenLabel } from '../../lib/dates'
import { needsJustification } from '../../lib/labels'
import { formatCents, parseMoney } from '../../lib/money'
import { newQuoteSchema, type NewQuoteForm } from '../../lib/schemas'
import { QuotesBadge } from '../../components/features/procurements/QuotesBadge'

export function ProcurementPage() {
  const { t } = useTranslation()
  const { id = '' } = useParams()
  const me = useCurrentUser()
  const details = useProcurement(id)
  const [choosing, setChoosing] = useState<string | null>(null)

  if (details.isPending) return <Loading />
  if (details.isError) return (
    <div className="flex flex-col gap-3">
      <ErrorNote>{errorMessage(details.error)}</ErrorNote>
      <Link to="/procurements" className="underline underline-offset-4">{t('Back to hirings')}</Link>
    </div>
  )

  const procurement = details.data
  const decided = procurement.status === 'Decided'
  const writes = me.can(Permission.FinanceWrite) && !decided
  const missing = procurement.requiredQuotes - procurement.quotes.length

  return (
    <div className="flex max-w-reading flex-col gap-5">
      <DetailHeader back="/procurements" backLabel={t('Back to hirings')} title={procurement.title}>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-small text-muted">
          <span>{decided ? t('Decided {{when}}', { when: whenLabel(procurement.decidedAt!) }) : t('Gathering quotes')}</span>
          <QuotesBadge procurement={procurement} />
        </div>
        {procurement.description && <p className="whitespace-pre-wrap">{procurement.description}</p>}
      </DetailHeader>

      {!decided && missing > 0 && (
        <p className="text-muted">{t('{{count}} more quotes are needed to reach three.', { count: missing })}</p>
      )}
      {decided && procurement.justification && (
        <Card title={t('Why this quote was chosen')}>
          <p className="whitespace-pre-wrap">{procurement.justification}</p>
        </Card>
      )}

      <Card title={t('Quotes')}>
        {procurement.quotes.length === 0 && <EmptyState>{t('No quotes yet.')}</EmptyState>}
        <List>
          {procurement.quotes.map((quote, index) => (
            <QuoteRow key={quote.id} quote={quote} cheapest={index === 0 && procurement.quotes.length > 1}
              chosen={quote.id === procurement.chosenQuoteId} onChoose={writes && choosing !== quote.id ? () => setChoosing(quote.id) : undefined}>
              {writes && choosing === quote.id && <Decision procurement={procurement} quote={quote} onClose={() => setChoosing(null)} />}
            </QuoteRow>
          ))}
        </List>
      </Card>

      {writes && <NewQuote id={procurement.id} />}
    </div>
  )
}

function QuoteRow({ quote, cheapest, chosen, onChoose, children }: {
  quote: Quote; cheapest: boolean; chosen: boolean; onChoose?: () => void; children?: React.ReactNode
}) {
  const { t } = useTranslation()
  return (
    <ListItem className={cx('flex flex-col gap-2', chosen && '-mx-2 rounded-field bg-accent-soft px-2')}>
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <span className="min-w-0 flex-1 basis-56">
          <b className="font-semibold">{quote.supplier}</b>{' '}
          {chosen && <Tag>{t('Chosen')}</Tag>} {cheapest && <Tag>{t('Lowest price')}</Tag>}
          {quote.notes && <span className="block whitespace-pre-wrap text-small text-muted">{quote.notes}</span>}
        </span>
        <span className="whitespace-nowrap font-semibold tabular-nums">{formatCents(quote.amountCents)}</span>
      </div>
      {(quote.fileId || onChoose) && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-small">
          {quote.fileId && <FileLink path={`/finance/files/${quote.fileId}`}>{t('See quote document')}</FileLink>}
          {onChoose && <button type="button" onClick={onChoose} className="font-semibold text-accent underline underline-offset-4">{t('Choose this quote')}</button>}
        </div>
      )}
      {children}
    </ListItem>
  )
}

function Decision({ procurement, quote, onClose }: { procurement: Procurement; quote: Quote; onClose: () => void }) {
  const { t } = useTranslation()
  const decide = useDecideProcurement(procurement.id)
  const [justification, setJustification] = useState('')
  const [missing, setMissing] = useState(false)
  const required = needsJustification(procurement, quote.id)
  const fieldId = `justification-${quote.id}`

  function submit(event: React.FormEvent) {
    event.preventDefault()
    if (required && !justification.trim()) return setMissing(true)
    decide.mutate({ quoteId: quote.id, justification: justification.trim() })
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-2 rounded-field border border-line bg-surface p-3">
      <Field htmlFor={fieldId} error={missing ? t('Explain the choice.') : undefined}
        label={required ? t('Why this quote (required)') : t('Why this quote (optional)')}
        hint={required
          ? t('There are fewer than three quotes or this is not the lowest price, so the reason is shown to everyone.')
          : t('The decision cannot be changed afterwards.')}>
        <Textarea id={fieldId} rows={2} maxLength={1000} aria-invalid={missing} value={justification}
          onChange={(e) => { setJustification(e.target.value); setMissing(false) }} />
      </Field>
      {decide.isError && <ErrorNote>{errorMessage(decide.error)}</ErrorNote>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={decide.isPending}>{t('Confirm {{supplier}}', { supplier: quote.supplier })}</Button>
        <Button variant="ghost" onClick={onClose}>{t('Cancel')}</Button>
      </div>
    </form>
  )
}

function NewQuote({ id }: { id: string }) {
  const { t } = useTranslation()
  const add = useAddQuote(id)
  const [file, setFile] = useState<File | null>(null)
  const [round, setRound] = useState(0)
  const form = useForm<NewQuoteForm>({ resolver: zodResolver(newQuoteSchema), defaultValues: { supplier: '', amount: '', notes: '' } })
  const errors = form.formState.errors

  const submit = form.handleSubmit(async (values) => {
    const ok = await add.mutateAsync({ supplier: values.supplier, amountCents: parseMoney(values.amount)!, notes: values.notes, file })
      .then(() => true, () => false)
    if (!ok) return
    form.reset()
    setFile(null)
    // A file field cannot be emptied by value; a new key gives a fresh one.
    setRound((n) => n + 1)
  })

  return (
    <Card title={t('Add quote')}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_170px]">
          <Field label={t('Supplier')} htmlFor="quote-supplier" error={errors.supplier?.message}>
            <Input id="quote-supplier" aria-invalid={!!errors.supplier} {...form.register('supplier')} />
          </Field>
          <Field label={t('Amount (R$)')} htmlFor="quote-amount" error={errors.amount?.message}>
            <Input id="quote-amount" inputMode="decimal" placeholder="0,00" aria-invalid={!!errors.amount} {...form.register('amount')} />
          </Field>
        </div>
        <Field label={t('What is included, term and warranty (optional)')} htmlFor="quote-notes" error={errors.notes?.message}>
          <Textarea id="quote-notes" rows={2} aria-invalid={!!errors.notes} {...form.register('notes')} />
        </Field>
        <Field label={t('Quote document (optional)')} htmlFor="quote-file" hint={t('PDF or photo, up to 10 MB.')}>
          <FileField key={round} id="quote-file" onChange={setFile} />
        </Field>
        {add.isError && <ErrorNote>{errorMessage(add.error)}</ErrorNote>}
        <div><Button type="submit" disabled={add.isPending}>{add.isPending ? t('Sending…') : t('Add quote')}</Button></div>
      </form>
    </Card>
  )
}
