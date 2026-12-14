import Box from '@mui/material/Box'
import Link from '@mui/material/Link'
import Typography from '@mui/material/Typography'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link as RouterLink, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { useAddQuote, useDecideProcurement, useProcurement } from '../../api/queries'
import { errorMessage } from '../../api/client'
import { Permission, type Procurement, type Quote } from '../../api/types'
import { useCurrentUser } from '../../app/session/me'
import { FileField } from '../../components/features/files/FileField'
import { FileLink } from '../../components/features/files/FileLink'
import { Button } from '../../components/design-system/button/Button'
import { Card } from '../../components/design-system/card/Card'
import { ErrorNote } from '../../components/design-system/error-note/ErrorNote'
import { Field } from '../../components/design-system/field/Field'
import { Loading } from '../../components/design-system/loading/Loading'
import { Tag } from '../../components/design-system/tag/Tag'
import { List } from '../../components/design-system/list/List'
import { ListItem } from '../../components/design-system/list-item/ListItem'
import { Textarea } from '../../components/design-system/textarea/Textarea'
import { Input } from '../../components/design-system/input/Input'
import { EmptyState } from '../../components/design-system/empty-state/EmptyState'
import { DetailHeader } from '../../components/design-system/detail-header/DetailHeader'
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <ErrorNote>{errorMessage(details.error)}</ErrorNote>
      <Link component={RouterLink} to="/procurements" sx={{ textUnderlineOffset: 4 }}>{t('Back to hirings')}</Link>
    </Box>
  )

  const procurement = details.data
  const decided = procurement.status === 'Decided'
  const writes = me.can(Permission.FinanceWrite) && !decided
  const missing = procurement.requiredQuotes - procurement.quotes.length

  return (
    <Box sx={{ maxWidth: 820, display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <DetailHeader back="/procurements" backLabel={t('Back to hirings')} title={procurement.title}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 1.5, rowGap: 1, typography: 'body2', color: 'text.secondary' }}>
          <span>{decided ? t('Decided {{when}}', { when: whenLabel(procurement.decidedAt!) }) : t('Gathering quotes')}</span>
          <QuotesBadge procurement={procurement} />
        </Box>
        {procurement.description && <Typography sx={{ whiteSpace: 'pre-wrap' }}>{procurement.description}</Typography>}
      </DetailHeader>

      {!decided && missing > 0 && (
        <Typography sx={{ color: 'text.secondary' }}>{t('{{count}} more quotes are needed to reach three.', { count: missing })}</Typography>
      )}
      {decided && procurement.justification && (
        <Card title={t('Why this quote was chosen')}>
          <Typography sx={{ whiteSpace: 'pre-wrap' }}>{procurement.justification}</Typography>
        </Card>
      )}

      <Card title={t('Quotes')}>
        {procurement.quotes.length === 0 && <EmptyState>{t('No quotes yet.')}</EmptyState>}
        <List dividers>
          {procurement.quotes.map((quote, index) => (
            <QuoteRow key={quote.id} quote={quote} cheapest={index === 0 && procurement.quotes.length > 1}
              chosen={quote.id === procurement.chosenQuoteId} onChoose={writes && choosing !== quote.id ? () => setChoosing(quote.id) : undefined}>
              {writes && choosing === quote.id && <Decision procurement={procurement} quote={quote} onClose={() => setChoosing(null)} />}
            </QuoteRow>
          ))}
        </List>
      </Card>

      {writes && <NewQuote id={procurement.id} />}
    </Box>
  )
}

function QuoteRow({ quote, cheapest, chosen, onChoose, children }: {
  quote: Quote; cheapest: boolean; chosen: boolean; onChoose?: () => void; children?: React.ReactNode
}) {
  const { t } = useTranslation()
  return (
    <ListItem><Box sx={[{ display: 'flex', flexDirection: 'column', gap: 1 }, chosen && { mx: -1, borderRadius: 1, bgcolor: 'primary.soft', px: 1 }]}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 2, rowGap: 0.5 }}>
        <Box component="span" sx={{ minWidth: 0, flex: '1 1 224px' }}>
          <Box component="b" sx={{ fontWeight: 600 }}>{quote.supplier}</Box>{' '}
          {chosen && <Tag>{t('Chosen')}</Tag>} {cheapest && <Tag>{t('Lowest price')}</Tag>}
          {quote.notes && <Typography component="span" variant="body2" sx={{ display: 'block', whiteSpace: 'pre-wrap', color: 'text.secondary' }}>{quote.notes}</Typography>}
        </Box>
        <Box component="span" sx={{ whiteSpace: 'nowrap', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{formatCents(quote.amountCents)}</Box>
      </Box>
      {(quote.fileId || onChoose) && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 2, rowGap: 0.5, typography: 'body2' }}>
          {quote.fileId && <FileLink path={`/finance/files/${quote.fileId}`}>{t('See quote document')}</FileLink>}
          {onChoose && <Link component="button" type="button" onClick={onChoose} sx={{ fontWeight: 600, color: 'primary.main', textUnderlineOffset: 4 }}>{t('Choose this quote')}</Link>}
        </Box>
      )}
      {children}
    </Box></ListItem>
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
    <Box component="form" onSubmit={submit} noValidate
      sx={{ display: 'flex', flexDirection: 'column', gap: 1, borderRadius: 1, border: 1, borderColor: 'divider', bgcolor: 'background.paper', p: 1.5 }}>
      <Field htmlFor={fieldId} error={missing ? t('Explain the choice.') : undefined}
        label={required ? t('Why this quote (required)') : t('Why this quote (optional)')}
        hint={required
          ? t('There are fewer than three quotes or this is not the lowest price, so the reason is shown to everyone.')
          : t('The decision cannot be changed afterwards.')}>
        <Textarea id={fieldId} rows={2} maxLength={1000} aria-invalid={missing} value={justification}
          onChange={(e) => { setJustification(e.target.value); setMissing(false) }} />
      </Field>
      {decide.isError && <ErrorNote>{errorMessage(decide.error)}</ErrorNote>}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
        <Button variant="contained" type="submit" fullWidth={false} disabled={decide.isPending}>{t('Confirm {{supplier}}', { supplier: quote.supplier })}</Button>
        <Button variant="outlined" color="inherit" onClick={onClose}>{t('Cancel')}</Button>
      </Box>
    </Box>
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
      <Box component="form" onSubmit={submit} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { sm: 'minmax(0, 1fr) 170px' } }}>
          <Field label={t('Supplier')} htmlFor="quote-supplier" error={errors.supplier?.message}>
            <Input id="quote-supplier" aria-invalid={!!errors.supplier} {...form.register('supplier')} />
          </Field>
          <Field label={t('Amount (R$)')} htmlFor="quote-amount" error={errors.amount?.message}>
            <Input id="quote-amount" inputMode="decimal" placeholder="0,00" aria-invalid={!!errors.amount} {...form.register('amount')} />
          </Field>
        </Box>
        <Field label={t('What is included, term and warranty (optional)')} htmlFor="quote-notes" error={errors.notes?.message}>
          <Textarea id="quote-notes" rows={2} aria-invalid={!!errors.notes} {...form.register('notes')} />
        </Field>
        <Field label={t('Quote document (optional)')} htmlFor="quote-file" hint={t('PDF or photo, up to 10 MB.')}>
          <FileField key={round} id="quote-file" onChange={setFile} />
        </Field>
        {add.isError && <ErrorNote>{errorMessage(add.error)}</ErrorNote>}
        <Box><Button variant="contained" type="submit" fullWidth={false} disabled={add.isPending}>{add.isPending ? t('Sending…') : t('Add quote')}</Button></Box>
      </Box>
    </Card>
  )
}
